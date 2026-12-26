import argparse
import json
import random
import sys
from datetime import UTC, datetime, timedelta
from pathlib import Path

from alembic.config import Config
from sqlmodel import Session, SQLModel, select

from alembic import command

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from _db_guard import require_local_db

from models import (
    BuyIn,
    Division,
    DivisionPlayer,
    Game,
    Match,
    MatchMessage,
    MatchScoreSubmission,
    Message,
    Payment,
    Player,
    SessionDivision,
    User,
)
from models import Session as OPLSession
from services.auth import DEMO_PLAYER_EMAIL
from services.buy_ins import buy_in_amount
from services.database import engine
from services.conduct import Outbox
from services.disputes import settle_mismatch
from services.scoring import refresh_upcoming_matches, set_match_weights
from utils import calculate_rating_change, get_match_weight, get_player_weight

TEST_DATA = json.loads((Path(__file__).parent / "test_data.json").read_text())


def progress_bar(current: int, total: int, width: int = 30):
    pct = current / total
    filled = int(width * pct)
    bar = "█" * filled + "░" * (width - filled)
    print(f"\r  [{bar}] {current}/{total}", end="", flush=True)
    if current == total:
        print()


def init_divisions_table():
    with Session(engine) as session:
        # No day of the week: players arrange their own time
        session.add(Division(name="Springs Division A"))
        session.add(Division(name="Springs Division B"))
        session.commit()


def session_name(start_date: datetime) -> str:
    season = ("Winter", "Spring", "Summer", "Fall")[start_date.month % 12 // 3]
    return f"{season} {start_date.year}"


def init_sessions_table(start_date: datetime):
    with Session(engine) as session:
        opl_session = OPLSession(name=session_name(start_date), dues=10)
        session.add(opl_session)
        session.flush()
        for division in session.exec(select(Division)).all():
            session.add(SessionDivision(
                session_id=opl_session.session_id, division_id=division.division_id
            ))
        session.commit()


def init_players_table(num_players: int, player_emails: list[str]):
    players = random.sample(TEST_DATA, min(num_players, len(TEST_DATA)))
    # The first test player joins division 1. Keep that one even, so they never have a
    # bye, and the other one odd, so that byes still show up somewhere.
    division1_size = (len(players) // 2 - 1) // 2 * 2 + 1
    divisions = [1] * division1_size + [2] * (len(players) - division1_size)
    random.shuffle(divisions)
    total = len(players) + len(player_emails)
    with Session(engine) as session:
        for i, p in enumerate(players):
            player = Player(
                first_name=p["first_name"],
                last_name=p["last_name"],
                phone=f"719-555-{100 + i:04d}",
                email=f"{p['first_name']}.{p['last_name']}@example.com".lower(),
                games_played=0,
                # Made-up addresses: never email them.
                email_notifications=False,
                match_reminders=False,
            )
            session.add(player)
            session.flush()
            # Seeded players have already agreed to the league rules
            session.add(User(email=player.email, player_id=player.player_id, rules_accepted_at=datetime.utcnow()))
            session.add(DivisionPlayer(division_id=divisions[i], player_id=player.player_id))
            progress_bar(i + 1, total)

        for j, email in enumerate(player_emails):
            if email == DEMO_PLAYER_EMAIL:
                first_name, last_name = "Sam", "Keller"
            else:
                first_name = "Demo"
                last_name = "Account" if len(player_emails) == 1 else f"Account {j + 1}"
            test_player = Player(
                first_name=first_name,
                last_name=last_name,
                phone=f"719-555-{199 - j:04d}",
                email=email,
                games_played=0,
            )
            session.add(test_player)
            session.flush()
            # Link to existing user if already created (e.g. admin), otherwise create
            existing_user = session.exec(select(User).where(User.email == email)).first()
            if existing_user:
                existing_user.player_id = test_player.player_id
                existing_user.rules_accepted_at = datetime.utcnow()
            else:
                session.add(User(email=email, player_id=test_player.player_id, rules_accepted_at=datetime.utcnow()))
            division_id = 1 if j == 0 else 2
            session.add(DivisionPlayer(division_id=division_id, player_id=test_player.player_id))
            progress_bar(len(players) + j + 1, total)

        session.commit()


def init_buy_ins(start_date: datetime):
    """Everyone paid to join, a few days before the session started."""
    paid_at = start_date - timedelta(days=5)
    with Session(engine) as session:
        opl_session = session.exec(select(OPLSession)).first()
        for player in session.exec(select(Player)):
            session.add(BuyIn(
                session_id=opl_session.session_id,
                player_id=player.player_id,
                amount=buy_in_amount(opl_session),
                payment_method=random.choice(("cashapp", "venmo", "zelle")),
                player_confirmed_at=paid_at,
                admin_confirmed_at=paid_at + timedelta(hours=3),
                status="confirmed",
            ))
        session.commit()


def init_matches_table(start_date: datetime):
    from utils import schedule_round_robin

    with Session(engine) as session:
        opl_session = session.exec(select(OPLSession)).first()
        divisions = session.exec(select(Division)).all()
        for i, division in enumerate(divisions):
            players = session.exec(
                select(Player).join(DivisionPlayer, Player.player_id == DivisionPlayer.player_id)
                .where(DivisionPlayer.division_id == division.division_id)
            ).all()
            matches = schedule_round_robin(players, start_date, opl_session.session_id, division.division_id, is_weekly=True)
            session.add_all(matches)
            progress_bar(i + 1, len(divisions))
        session.commit()


def play_match(match: Match, p1: Player, p2: Player, skills: dict[int, float]) -> list[dict]:
    """Make up a result. Players below their real skill win more often, so ratings settle."""
    edge = (skills[p1.player_id] - p1.rating) - (skills[p2.player_id] - p2.rating)
    p1_chance = min(0.85, max(0.15, 0.5 + edge / 700))
    p1_weight, p2_weight = get_match_weight(p1.rating, p2.rating)

    games = []
    wins = {p1.player_id: 0, p2.player_id: 0}
    while max(wins.values()) < match.race:
        p1_won = random.random() < p1_chance
        winner, loser = (p1, p2) if p1_won else (p2, p1)
        games.append({
            "winner_id": winner.player_id,
            "loser_id": loser.player_id,
            "balls_remaining": random.randint(1, p2_weight if p1_won else p1_weight),
        })
        wins[winner.player_id] += 1
    return games


def complete_match(session: Session, match: Match, p1: Player, p2: Player, games: list[dict]):
    match.player1_rating, match.player2_rating = p1.rating, p2.rating
    match.player1_weight, match.player2_weight = get_match_weight(p1.rating, p2.rating)
    played = match.scheduled_date + timedelta(days=random.randint(0, 5), hours=random.randint(17, 20))
    players = {p1.player_id: p1, p2.player_id: p2}

    for i, game in enumerate(games):
        winner, loser = players[game["winner_id"]], players[game["loser_id"]]
        winner_change, loser_change = calculate_rating_change(
            winner.games_played,
            loser.games_played,
            game["balls_remaining"],
            get_player_weight(match, loser.player_id),
        )
        session.add(Game(
            match_id=match.match_id,
            winner_rating=winner.rating,
            loser_rating=loser.rating,
            winner_rating_change=winner_change,
            loser_rating_change=loser_change,
            played_date=played + timedelta(minutes=25 * i),
            **game,
        ))
        winner.rating += winner_change
        loser.rating += loser_change
        winner.games_played += 1
        loser.games_played += 1

    # The last game always goes to the match winner
    match.winner_id, match.loser_id = games[-1]["winner_id"], games[-1]["loser_id"]
    match.completed = True

    # A match only counts once both players' dues are confirmed
    for player_id in players:
        now = datetime.now(UTC).replace(tzinfo=None)
        paid = min(played + timedelta(hours=random.randint(1, 30)), now - timedelta(hours=21))
        report_payment(
            session, match, player_id, random.choice(PAYMENT_METHODS), confirmed=True, sent=paid
        )


def submit_scores(session: Session, match: Match, games1: list[dict], games2: list[dict], **fields):
    for player_id, games in ((match.player1_id, games1), (match.player2_id, games2)):
        session.add(MatchScoreSubmission(
            match_id=match.match_id,
            submitted_by_player_id=player_id,
            games_json=json.dumps(games),
            **fields,
        ))


def settle_old_mismatches():
    """Settle score mismatches over a day old, as the API does every hour, but without emails."""
    with Session(engine) as session:
        stale = session.exec(
            select(MatchScoreSubmission).where(MatchScoreSubmission.status == "needs_review")
        ).all()
        by_match: dict[int, list[MatchScoreSubmission]] = {}
        for submission in stale:
            by_match.setdefault(submission.match_id, []).append(submission)
        for match_id, submissions in by_match.items():
            settle_mismatch(session, session.get(Match, match_id), submissions, Outbox())
        session.commit()


PAYMENT_METHODS = ["cashapp", "venmo", "zelle"]


def report_payment(
    session: Session,
    match: Match,
    player_id: int,
    method: str,
    confirmed: bool = False,
    sent: datetime | None = None,
):
    now = datetime.now(UTC).replace(tzinfo=None)
    sent = sent or now - timedelta(hours=random.randint(4, 40))
    confirmed_at = min(sent + timedelta(hours=random.randint(1, 20)), now - timedelta(minutes=30))
    session.add(Payment(
        match_id=match.match_id,
        player_id=player_id,
        amount=10,
        payment_method=method,
        player_confirmed_at=sent,
        admin_confirmed_at=confirmed_at if confirmed else None,
        status="confirmed" if confirmed else "player_pending",
    ))


def add_chat(
    session: Session,
    match: Match,
    first_sender_id: int,
    texts: list[str],
    unread: int = 0,
    end: datetime | None = None,
):
    """A chat where the players take turns, up to `end`, or now if there isn't one.

    The last `unread` messages haven't been seen.
    """
    other_id = match.player2_id if first_sender_id == match.player1_id else match.player1_id
    end = end or datetime.now(UTC).replace(tzinfo=None)
    start = end - timedelta(hours=len(texts) + 1)
    for i, text in enumerate(texts):
        sent = start + timedelta(hours=i, minutes=random.randint(0, 40))
        session.add(MatchMessage(
            match_id=match.match_id,
            sender_id=other_id if i % 2 else first_sender_id,
            body=text,
            created_at=sent,
            read_at=None if i >= len(texts) - unread else sent + timedelta(minutes=10),
            notified_at=sent,  # never email these
        ))


def play_session():
    """Play every match up to today, leaving a few at each stage for the app to show."""
    today = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
    this_week = today - timedelta(days=today.weekday())
    last_week = this_week - timedelta(weeks=1)
    next_week = this_week + timedelta(weeks=1)

    with Session(engine) as session:
        players = {p.player_id: p for p in session.exec(select(Player)).all()}
        # Test players are added last
        test_player = max(players.values(), key=lambda p: p.player_id)
        skills = {player_id: random.gauss(600, 110) for player_id in players}
        skills[test_player.player_id] = 690

        matches = session.exec(select(Match).order_by(Match.scheduled_date, Match.match_id)).all()
        for match in matches:
            if match.is_bye and match.scheduled_date < this_week:
                match.completed = True
        matches = [m for m in matches if not m.is_bye]

        def in_week(week: datetime) -> tuple[Match | None, list[Match]]:
            """The test player's match that week, and everyone else's."""
            week_matches = [m for m in matches if m.scheduled_date == week]
            theirs = [
                m for m in week_matches if test_player.player_id in (m.player1_id, m.player2_id)
            ]
            return next(iter(theirs), None), [m for m in week_matches if m not in theirs]

        my_last, others_last = in_week(last_week)
        my_current, others_current = in_week(this_week)
        my_next, _ = in_week(next_week)
        disputed, awaiting_both, awaiting_one = others_last[:3]
        voided = others_last[3] if len(others_last) > 3 else None

        # How far into the week it is decides how many of this week's matches are done
        done_this_week = others_current[: len(others_current) * today.weekday() // 7]
        unfinished = [m for m in (disputed, awaiting_both, awaiting_one, voided, my_last) if m]
        to_play = [m for m in matches if m.scheduled_date < this_week and m not in unfinished]
        to_play += done_this_week

        for i, match in enumerate(to_play):
            p1, p2 = players[match.player1_id], players[match.player2_id]
            complete_match(session, match, p1, p2, play_match(match, p1, p2, skills))
            progress_bar(i + 1, len(to_play))

        # Refreshing leaves these alone, because their week has started
        for match in matches:
            if not match.completed:
                set_match_weights(session, match)

        # Agreed on the score, waiting for dues
        for match in (awaiting_both, awaiting_one, my_last):
            if match:
                games = play_match(match, players[match.player1_id], players[match.player2_id], skills)
                submit_scores(session, match, games, games, status="confirmed")
                match.score_status = "confirmed"
        report_payment(session, awaiting_both, awaiting_both.player1_id, "venmo")
        report_payment(session, awaiting_both, awaiting_both.player2_id, "cashapp")
        report_payment(session, awaiting_one, awaiting_one.player1_id, "zelle", confirmed=True)
        report_payment(session, awaiting_one, awaiting_one.player2_id, "venmo")
        if my_last:
            opponent_id = my_last.player1_id + my_last.player2_id - test_player.player_id
            report_payment(session, my_last, test_player.player_id, "cashapp")
            report_payment(session, my_last, opponent_id, "venmo", confirmed=True)

        # Scores that didn't match a day and a half ago. They're settled below, as the API does.
        mismatched_at = datetime.now(UTC).replace(tzinfo=None) - timedelta(hours=30)

        def mismatch(match: Match, games: list[dict], other_games: list[dict]):
            submit_scores(
                session, match, games, other_games,
                status="needs_review",
                needs_review_since=mismatched_at,
            )
            match.score_status = "needs_review"
            match.mismatched_at = mismatched_at

        # One player remembers the first two games differently, which goes to the admin
        p1, p2 = players[disputed.player1_id], players[disputed.player2_id]
        games = play_match(disputed, p1, p2, skills)
        mismatch(disputed, games, [
            {**game, "balls_remaining": game["balls_remaining"] % 4 + 1} if i < 2 else game
            for i, game in enumerate(games)
        ])

        # They disagree on who won the last game of a hill-hill match, which voids it
        if voided:
            p1, p2 = players[voided.player1_id], players[voided.player2_id]
            for _ in range(100):
                games = play_match(voided, p1, p2, skills)
                if len(games) == 2 * voided.race - 1:
                    break
            last = games[-1]
            flipped = {**last, "winner_id": last["loser_id"], "loser_id": last["winner_id"]}
            mismatch(voided, games, [*games[:-1], flipped])
        add_chat(session, disputed, p1.player_id, [
            "I think you put the wrong score in for the first game",
            "Pretty sure mine is right, I wrote it down",
            "Ok, let's have the admin sort it out",
        ])

        if my_current:
            add_chat(session, my_current, test_player.player_id, [
                "Hey, when works for you this week?",
                "Weekends are best for me. Sunday afternoon?",
                "Sunday at 2 works. Same place as last time?",
                "Perfect, see you then",
            ])
        if my_next:
            opponent_id = my_next.player1_id + my_next.player2_id - test_player.player_id
            add_chat(session, my_next, opponent_id, [
                "Looks like we play each other next week. Are you free Wednesday evening?",
                "Wednesday works, any time after 6",
                "Great, how about 6:30?",
            ], unread=1)

        # Closed, because their weeks are over. Written on the Monday evening, in UTC.
        monday_evening = timedelta(days=1, hours=2)
        my_earlier, _ = in_week(last_week - timedelta(weeks=1))
        if my_last:
            add_chat(session, my_last, test_player.player_id, [
                "Hey, are you around Thursday for our match?",
                "Thursday's good. 7 ok?",
                "7 works, see you there",
            ], end=last_week + monday_evening)
        if my_earlier:
            opponent_id = my_earlier.player1_id + my_earlier.player2_id - test_player.player_id
            add_chat(session, my_earlier, opponent_id, [
                "Can we play early this week? I'm out of town from Friday",
                "Sure, how about tomorrow after work?",
                "Perfect. I'll grab us a table for 5:30",
                "Sounds good",
            ], end=my_earlier.scheduled_date + monday_evening)

        session.flush()
        refresh_upcoming_matches(session, players)
        session.commit()


def init_announcements(start_date: datetime):
    with Session(engine) as session:
        admin = session.exec(select(User).where(User.is_admin)).first()
        session.add(Message(
            subject=f"Welcome to {session_name(start_date)}",
            body=(
                "Welcome to the new session! Your full schedule is on your profile.\n\n"
                "You can play your match any day from Monday to Sunday. Use the chat button next to "
                "the match to agree on a time and place with your opponent."
            ),
            sender_id=admin.user_id,
            recipient_type="league",
            created_at=start_date - timedelta(days=2),
        ))
        session.add(Message(
            subject="Enter your scores by Sunday",
            body=(
                "A quick reminder that **both players** need to enter the score, and that scoring "
                "closes on Sunday night. Once your scores match, you can pay your dues from your profile."
            ),
            sender_id=admin.user_id,
            recipient_type="league",
            created_at=datetime.now(UTC).replace(tzinfo=None) - timedelta(days=3),
        ))
        session.commit()


if __name__ == "__main__":
    require_local_db(engine)
    parser = argparse.ArgumentParser(description="Initialize the OPL test database")
    parser.add_argument("--num-players", type=int, default=20, help="Number of players to create")
    parser.add_argument("--start-date", type=str, default=None, help="Schedule start date (YYYY-MM-DD). Defaults to today")
    parser.add_argument("--player-email", type=str, nargs="+", default=[], help="Email address(es) for test players")
    args = parser.parse_args()
    if args.num_players < 10:
        parser.error("--num-players must be at least 10")

    print("Script starting...", flush=True)
    if args.start_date:
        start_date = datetime.strptime(args.start_date, "%Y-%m-%d")
    else:
        today = datetime.now()
        current_monday = (today - timedelta(days=today.weekday())).replace(hour=0, minute=0, second=0, microsecond=0)
        start_date = current_monday - timedelta(weeks=9)

    print(f"Connecting to database...\n  URL: {engine.url}", flush=True)
    for attempt in range(1, 13):
        try:
            with engine.connect() as conn:
                from sqlalchemy import text
                conn.execute(text("SELECT 1"))
            print("  Connected.\n", flush=True)
            break
        except Exception as e:
            print(f"  Attempt {attempt}/12 failed: {e}", flush=True)
            if attempt == 12:
                print("  Could not connect to database. Is the Postgres machine running?", flush=True)
                sys.exit(1)
            import time
            time.sleep(5)

    print("Dropping tables...", flush=True)
    SQLModel.metadata.drop_all(engine)
    print("Creating tables...", flush=True)
    SQLModel.metadata.create_all(engine)
    alembic_cfg = Config(str(Path(__file__).resolve().parent.parent / "alembic.ini"))
    command.stamp(alembic_cfg, "head")
    print("  Done.\n", flush=True)

    print("Creating admin user...", flush=True)
    with Session(engine) as session:
        session.add(User(email="admin@csopl.com", is_admin=True))
        session.commit()
    print("  Done.\n", flush=True)

    print("Creating divisions...", flush=True)
    init_divisions_table()
    print("  Done.\n", flush=True)

    print("Creating sessions...", flush=True)
    init_sessions_table(start_date)
    print("  Done.\n", flush=True)

    print(f"Creating {args.num_players} players...", flush=True)
    init_players_table(args.num_players, args.player_email or [])
    print()

    print()

    print("Adding buy-ins...", flush=True)
    init_buy_ins(start_date)
    print("  Done.\n", flush=True)

    print("Scheduling matches...", flush=True)
    init_matches_table(start_date)
    print("  Done.\n", flush=True)

    print("Playing matches...", flush=True)
    play_session()
    settle_old_mismatches()
    print("  Done.\n", flush=True)

    print("Writing announcements...", flush=True)
    init_announcements(start_date)
    print("\nDone!", flush=True)
    sys.exit(0)
