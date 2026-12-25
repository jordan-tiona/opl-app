"""Strikes against players, what they lead to, and how often their scores have been disputed.

A strike lasts six months. A player's second active strike brings a written warning; the third
forfeits the rest of the session: their remaining matches, and any matches voided in disputes
with them, become byes for their opponents.
"""

import logging
from datetime import datetime

from sqlalchemy import or_
from sqlmodel import Session, func, select

from models import (
    STRIKE_LIFETIME,
    Division,
    Forfeit,
    Match,
    Message,
    MessageRecipient,
    Player,
    PlayerRecord,
    Strike,
    StrikeResponse,
    User,
)
from models import Session as LeagueSession
from services.email_service import UI_URL, player_emails_enabled, send_email
from services.plain_text import plain
from services.scoring import (
    LEAGUE_TZ,
    league_now,
    match_week_bounds,
    set_match_weights,
    to_league_time,
    week_has_started,
)

logger = logging.getLogger(__name__)

WARNING_STRIKES = 2
FORFEIT_STRIKES = 3


class Outbox:
    """Emails to send once the changes behind them are saved."""

    def __init__(self) -> None:
        self.emails: list[tuple[str, str, str]] = []

    def email(self, address: str | None, subject: str, body: str) -> None:
        if address:
            self.emails.append((address, subject, body))

    def email_player(self, player: Player, subject: str, body: str) -> None:
        if not player.deleted:
            self.email(player.email, subject, body)

    def email_admins(self, session: Session, subject: str, body: str) -> None:
        for admin in session.exec(select(User).where(User.is_admin == True)):  # noqa: E712
            self.email(admin.email, subject, body)

    async def send(self) -> None:
        if not player_emails_enabled():
            return
        for address, subject, body in self.emails:
            try:
                await send_email([address], subject, body)
            except Exception:  # one failed email must not stop the rest
                logger.exception('Email failed: %s', subject)


def post_message(session: Session, subject: str, body: str, player_ids) -> None:
    """An in-app message from the league to these players."""
    admin = session.exec(select(User).where(User.is_admin == True)).first()  # noqa: E712
    if not admin:
        return
    message = Message(subject=subject, body=body, sender_id=admin.user_id, recipient_type='player')
    session.add(message)
    session.flush()
    for player_id in dict.fromkeys(p for p in player_ids if p):
        session.add(MessageRecipient(message_id=message.message_id, player_id=player_id))


def full_name(player: Player) -> str:
    return f'{player.first_name} {player.last_name}'


def active_strikes(session: Session, player_id: int, now: datetime | None = None) -> list[Strike]:
    now = now or datetime.utcnow()
    return session.exec(
        select(Strike).where(
            Strike.player_id == player_id,
            Strike.removed_at == None,  # noqa: E711
            Strike.given_at > now - STRIKE_LIFETIME,
        )
    ).all()


def give_strike(
    session: Session,
    player_id: int,
    reason: str,
    outbox: Outbox,
    match_id: int | None = None,
    by_user_id: int | None = None,
) -> Strike:
    """Give a strike, then the warning or forfeit it calls for."""
    strike = Strike(
        player_id=player_id, match_id=match_id, reason=reason, given_by_user_id=by_user_id
    )
    session.add(strike)
    session.flush()

    count = len(active_strikes(session, player_id))
    player = session.get(Player, player_id)
    if count == WARNING_STRIKES:
        _warn(session, player, strike, outbox)
    elif count >= FORFEIT_STRIKES:
        match = session.get(Match, match_id) if match_id else None
        if match and match.session_id:
            forfeit_session(session, player, match.session_id, strike, outbox)
    return strike


def _warn(session: Session, player: Player, strike: Strike, outbox: Outbox) -> None:
    subject = 'Warning: you have two strikes'
    body = (
        f'Hi {plain(player.first_name)},\n\n'
        f'You now have two strikes. The latest was for: {strike.reason}.\n\n'
        'Strikes last six months. A third strike while these are active means forfeiting the '
        'rest of the session, and with it your place in the end of session tournament.\n\n'
        'If you think a strike is a mistake, message the league admin.'
    )
    post_message(session, subject, body, [player.player_id])
    outbox.email_player(
        player, f'{subject} - CSOPL', body + f'\n\n[Open the App]({UI_URL})\n\n— CSOPL'
    )


def remaining_week(match: Match, now: datetime) -> bool:
    """Whether the match's week hasn't ended yet."""
    return now <= match_week_bounds(match.scheduled_date)[1]


def has_forfeited(session: Session, player_id: int | None, session_id: int | None) -> bool:
    """Whether the player is out of the rest of the session."""
    return (
        session.exec(
            select(Forfeit).where(
                Forfeit.player_id == player_id,
                Forfeit.session_id == session_id,
                Forfeit.reversed_at == None,  # noqa: E711
            )
        ).first()
        is not None
    )


def is_out(session: Session, player_id: int, session_id: int | None) -> bool:
    """Whether the player won't play in the session again: they forfeited it, or left the league."""
    return session.get(Player, player_id).deleted or has_forfeited(session, player_id, session_id)


def forfeit_session(
    session: Session, player: Player, session_id: int, strike: Strike | None, outbox: Outbox
) -> Forfeit | None:
    """Take the player out of the rest of the session. Does nothing if they're already out, or
    the session has ended."""
    if has_forfeited(session, player.player_id, session_id):
        return None

    league_session = session.get(LeagueSession, session_id)
    session_name = league_session.name if league_session else 'the session'
    if league_session and not league_session.active:
        # Nothing is left to forfeit, and the admin can still overturn the match behind this
        outbox.email_admins(
            session,
            f'{full_name(player)} got a third strike - CSOPL',
            f'{plain(full_name(player))} got a third strike '
            f'({strike.reason if strike else "no strike"}) after {session_name} ended, so they have '
            'not forfeited it. Whether they can play in its tournament is up to you.',
        )
        return None

    forfeit = Forfeit(
        player_id=player.player_id,
        session_id=session_id,
        strike_id=strike.strike_id if strike else None,
    )
    session.add(forfeit)

    now = datetime.now(LEAGUE_TZ).replace(tzinfo=None)
    opponents: list[int] = []
    for match in _session_matches(session, player.player_id, session_id):
        if match.completed:
            continue
        if match.is_bye:
            # They tried to play this one, so it stays theirs
            if match.no_show_strike_id is not None:
                continue
            # No more byes for them either
            this_match = strike is not None and strike.match_id == match.match_id
            if not (this_match or remaining_week(match, now)):
                continue
            if match.disputed_at is not None and match.forfeited_by_player_id is not None:
                # Their opponent is out too, so the voided match is nobody's bye
                unmake_bye(match)
            else:
                match.deleted = True
                match.forfeited_by_player_id = player.player_id
            session.add(match)
            continue
        voided = match.incompleted and match.disputed_at is not None
        if voided or (_is_unplayed(match) and remaining_week(match, now)):
            opponents.append(_make_bye(match, player.player_id))
            session.add(match)

    subject = f'You have forfeited the rest of {session_name}'
    body = (
        f'Hi {plain(player.first_name)},\n\n'
        f'That is your third strike in six months, so you have forfeited the rest of '
        f'{session_name}. Your remaining matches are byes for your opponents, and you are no '
        'longer eligible for the end of session tournament.\n\n'
        'If you think this is a mistake, message the league admin.'
    )
    post_message(session, subject, body, [player.player_id])
    outbox.email_player(player, f'{subject} - CSOPL', body + '\n\n— CSOPL')

    if opponents:
        post_message(
            session,
            f'{full_name(player)} has left {session_name}',
            f'{plain(full_name(player))} has forfeited the rest of {session_name}. Your remaining '
            f'matches against them are now byes, which count for your average points per match.',
            opponents,
        )
    outbox.email_admins(
        session,
        f'{full_name(player)} forfeited {session_name} - CSOPL',
        f'{plain(full_name(player))} got a third strike ({strike.reason if strike else "no strike"}) '
        f'and has forfeited the rest of {session_name}. {len(opponents)} match(es) became byes '
        f'for their opponents.\n\nRemoving one of their strikes puts them back in the session.',
    )
    return forfeit


def leave_league(session: Session, player: Player) -> None:
    """Remove a player, and turn their remaining matches into byes for their opponents, for good.

    Matches with a score stay, so they can still be settled, and so do ended sessions. Those get
    their byes if they become active again.
    """
    # The matches are locked before the player changes, in the same order as when a match is
    # completed. The other way around, the two could wait for each other.
    matches = session.exec(
        select(Match)
        .where(
            Match.completed == False,  # noqa: E712
            Match.deleted == False,  # noqa: E712
            or_(Match.player1_id == player.player_id, Match.player2_id == player.player_id),
            or_(
                Match.session_id.is_(None),
                Match.session_id.in_(select(LeagueSession.session_id).where(LeagueSession.active)),
            ),
        )
        .with_for_update()
    ).all()
    player.deleted = True
    session.add(player)

    now = league_now()
    opponents: list[int] = []
    for match in matches:
        if match.is_bye:
            # The ones so far count in the standings
            if not week_has_started(match.scheduled_date):
                match.deleted = True
                session.add(match)
        elif match.incompleted:
            # One voided in a dispute, as for a forfeit
            if opponent := bye_if_out(session, match):
                opponents.append(opponent.player_id)
        elif _is_unplayed(match) and remaining_week(match, now):
            opponents.append(_make_bye(match, player.player_id))
            session.add(match)

    if opponents:
        post_message(
            session,
            f'{full_name(player)} has left the league',
            f'{plain(full_name(player))} has left the league. Your remaining matches against them are '
            'now byes, which count for your average points per match.',
            opponents,
        )


def _is_unplayed(match: Match) -> bool:
    return not match.incompleted and match.score_status is None


def _session_matches(session: Session, player_id: int, session_id: int) -> list[Match]:
    return session.exec(
        select(Match).where(
            Match.session_id == session_id,
            Match.deleted == False,  # noqa: E712
            or_(Match.player1_id == player_id, Match.player2_id == player_id),
        )
    ).all()


def _make_bye(match: Match, forfeiter_id: int) -> int:
    """Turn a match into a bye for the other player, and return the other player's id."""
    if match.player1_id == forfeiter_id:
        match.player1_id, match.player2_id = match.player2_id, match.player1_id
        match.player1_rating, match.player2_rating = match.player2_rating, match.player1_rating
        match.player1_weight, match.player2_weight = (
            match.player2_weight or 0,
            match.player1_weight,
        )
    match.player2_id = None
    match.is_bye = True
    match.incompleted = False
    match.forfeited_by_player_id = forfeiter_id
    return match.player1_id


def unmake_bye(match: Match) -> None:
    """Turn a bye back into the match it was. One voided in a dispute goes back to being void."""
    match.player2_id = match.forfeited_by_player_id
    match.is_bye = False
    match.incompleted = match.disputed_at is not None
    match.forfeited_by_player_id = None


def give_no_show(
    session: Session, match: Match, absent_id: int, reason: str, outbox: Outbox, by_user_id: int
) -> None:
    """Give the player who missed the match a strike, and the other one a bye."""
    # A bye first, so that a third strike doesn't count it among the matches they forfeit
    _make_bye(match, absent_id)
    session.add(match)
    session.flush()
    strike = give_strike(
        session, absent_id, reason, outbox, match_id=match.match_id, by_user_id=by_user_id
    )
    match.no_show_strike_id = strike.strike_id
    session.add(match)


def bye_if_out(session: Session, match: Match) -> Player | None:
    """Turn a match voided in a dispute into a bye if one of its players has forfeited the session
    or left the league. Returns the player with the bye."""
    if match.disputed_at is None:
        return None
    players = (match.player1_id, match.player2_id)
    out = [p for p in players if is_out(session, p, match.session_id)]
    if len(out) != 1:
        return None
    opponent_id = _make_bye(match, out[0])
    session.add(match)
    return session.get(Player, opponent_id)


def reverse_forfeit(session: Session, forfeit: Forfeit) -> None:
    """Put the player back in the session: their matches and byes come back."""
    player_id = forfeit.player_id
    forfeit.reversed_at = datetime.utcnow()
    session.add(forfeit)
    forfeited = to_league_time(forfeit.created_at)
    # Nothing comes back in a deleted division, where opponents keep the byes they've had
    deleted_divisions = select(Division.division_id).where(Division.deleted)
    matches = session.exec(
        select(Match).where(
            Match.session_id == forfeit.session_id,
            Match.forfeited_by_player_id == player_id,
            # One they missed only comes back with the strike for it
            Match.no_show_strike_id.is_(None),
            or_(Match.division_id.is_(None), Match.division_id.not_in(deleted_divisions)),
        )
    ).all()
    for match in matches:
        if match.player1_id == player_id:
            match.deleted = False  # one of their own byes
            match.forfeited_by_player_id = None
        else:
            opponent = session.get(Player, match.player1_id)
            unmake_bye(match)
            if opponent.deleted:
                # They've left since, so it's this player's bye now. A voided one is handled below.
                match.deleted = False
                if not match.incompleted:
                    _make_bye(match, opponent.player_id)
                session.add(match)
                continue
            # A voided match keeps its weights, and so does one that had already started. The
            # others missed any rating changes since.
            if not (match.incompleted or week_has_started(match.scheduled_date, forfeited)):
                set_match_weights(session, match)
        session.add(match)

    # Voided matches against someone who is still out are their byes now
    for match in _session_matches(session, player_id, forfeit.session_id):
        if match.incompleted:
            bye_if_out(session, match)


def _still_stands(session: Session, forfeit: Forfeit) -> bool:
    """Whether three of the strikes behind a forfeit are left. Ones that have only expired since
    still count: a forfeit lasts for the rest of the session."""
    behind = active_strikes(session, forfeit.player_id, now=forfeit.created_at)
    return sum(s.given_at <= forfeit.created_at for s in behind) >= FORFEIT_STRIKES


def remove_strike(session: Session, strike: Strike) -> None:
    """Take a strike back, with any forfeit that no longer has three strikes behind it, and bring
    back the match if it was for missing one.

    A player who still has three active strikes stays out. Sessions that have ended stay as they
    are: their matches can't be played, so the opponents would only lose their byes.
    """
    strike.removed_at = datetime.utcnow()
    session.add(strike)
    session.flush()
    _reverse_fallen_forfeits(session, strike)
    session.flush()
    _bring_back_missed_matches(session, Match.no_show_strike_id == strike.strike_id)


def _bring_back_missed_matches(session: Session, which) -> None:
    """Undo the byes for matches a player missed, where the strike for it has been removed."""
    deleted_divisions = select(Division.division_id).where(Division.deleted)
    matches = session.exec(
        select(Match)
        .join(Strike, Strike.strike_id == Match.no_show_strike_id)
        .where(
            which,
            Strike.removed_at.is_not(None),
            Match.deleted == False,  # noqa: E712
            or_(Match.division_id.is_(None), Match.division_id.not_in(deleted_divisions)),
            or_(
                Match.session_id.is_(None),
                Match.session_id.in_(
                    select(LeagueSession.session_id).where(
                        LeagueSession.active,
                        LeagueSession.deleted == False,  # noqa: E712
                    )
                ),
            ),
        )
    ).all()
    for match in matches:
        match.no_show_strike_id = None
        # Someone who's out can't play it, so then it stays a bye, like the rest of theirs
        if not is_out(session, match.forfeited_by_player_id, match.session_id):
            opponent_id = match.player1_id
            unmake_bye(match)
            if is_out(session, opponent_id, match.session_id):
                _make_bye(match, opponent_id)
        session.add(match)


def _reverse_fallen_forfeits(session: Session, strike: Strike) -> None:
    if len(active_strikes(session, strike.player_id)) >= FORFEIT_STRIKES:
        return
    if session.get(Player, strike.player_id).deleted:
        return  # they've left, so their opponents keep the byes
    forfeits = session.exec(
        select(Forfeit)
        .join(LeagueSession, LeagueSession.session_id == Forfeit.session_id)
        .where(
            Forfeit.player_id == strike.player_id,
            Forfeit.reversed_at == None,  # noqa: E711
            LeagueSession.active == True,  # noqa: E712
            LeagueSession.deleted == False,  # noqa: E712
        )
    ).all()
    for forfeit in forfeits:
        if not _still_stands(session, forfeit):
            reverse_forfeit(session, forfeit)


def resume_session(session: Session, session_id: int) -> None:
    """Catch up on what happened while the session was inactive: undo forfeits and byes for missed
    matches whose strikes were removed, and give byes to the opponents of players who left."""
    forfeits = session.exec(
        select(Forfeit).where(Forfeit.session_id == session_id, Forfeit.reversed_at == None)  # noqa: E711
    ).all()
    for forfeit in forfeits:
        if session.get(Player, forfeit.player_id).deleted:
            continue  # they've left, so their opponents keep the byes
        strikes = active_strikes(session, forfeit.player_id)
        if len(strikes) < FORFEIT_STRIKES and not _still_stands(session, forfeit):
            reverse_forfeit(session, forfeit)

    session.flush()
    _bring_back_missed_matches(session, Match.session_id == session_id)

    players = select(Match.player1_id).where(Match.session_id == session_id)
    opponents = select(Match.player2_id).where(
        Match.session_id == session_id,
        Match.player2_id.is_not(None),
    )
    left = session.exec(
        select(Player).where(
            Player.deleted,
            or_(Player.player_id.in_(players), Player.player_id.in_(opponents)),
        )
    ).all()
    for player in left:
        leave_league(session, player)


def strike_response(strike: Strike, now: datetime) -> StrikeResponse:
    return StrikeResponse(
        **strike.model_dump(),
        expires_at=strike.given_at + STRIKE_LIFETIME,
        active=strike.is_active(now),
    )


def player_record(session: Session, player_id: int) -> PlayerRecord:
    now = datetime.utcnow()
    theirs = (
        select(func.count())
        .select_from(Match)
        .where(
            or_(
                Match.player1_id == player_id,
                Match.player2_id == player_id,
                Match.forfeited_by_player_id == player_id,
            ),
            Match.deleted == False,  # noqa: E712
            Match.mismatched_at.is_not(None),
        )
    )
    strikes = session.exec(
        select(Strike).where(Strike.player_id == player_id).order_by(Strike.given_at.desc())
    ).all()
    return PlayerRecord(
        player_id=player_id,
        mismatches=session.exec(theirs.where(Match.disputed_at.is_(None))).one(),
        disputes=session.exec(theirs.where(Match.disputed_at.is_not(None))).one(),
        strikes=[strike_response(s, now) for s in strikes],
    )
