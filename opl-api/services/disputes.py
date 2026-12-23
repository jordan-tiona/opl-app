"""Settling scores the players don't agree on.

After 24 hours, a mismatch over one game settles itself:
- If they only disagree on how many balls the loser had left, the closer score is used.
- If they disagree on who won it, the match is voided and both players get a strike.
Anything else goes to the admin.
"""

import json
from datetime import datetime

from fastapi import HTTPException
from sqlmodel import Session, select

from models import Match, MatchScoreSubmission, Player
from models import Session as LeagueSession
from services.conduct import Outbox, bye_if_forfeited, full_name, give_strike, post_message
from services.plain_text import plain
from services.scoring import match_week_bounds


def accept_submission(session: Session, match: Match, submission_id: int) -> None:
    """Confirm one player's scores and reject the other's. The match then waits for dues."""
    from routers.match import _complete_if_dues_settled

    submissions = session.exec(
        select(MatchScoreSubmission).where(MatchScoreSubmission.match_id == match.match_id)
    ).all()
    if submission_id not in {s.submission_id for s in submissions}:
        raise HTTPException(
            status_code=404, detail='Score not found. It may have been resubmitted.'
        )

    for submission in submissions:
        accepted = submission.submission_id == submission_id
        submission.status = 'confirmed' if accepted else 'rejected'
        session.add(submission)
    match.score_status = 'confirmed'
    match.incompleted = False
    session.add(match)
    _complete_if_dues_settled(match, session)


def void_match(session: Session, match: Match) -> None:
    """No result: neither score counts, and the players can't enter another."""
    for submission in session.exec(
        select(MatchScoreSubmission).where(MatchScoreSubmission.match_id == match.match_id)
    ):
        submission.status = 'rejected'
        session.add(submission)
    match.score_status = None
    match.incompleted = True
    session.add(match)


def differing_games(a: list[dict], b: list[dict]) -> list[int]:
    """The positions of the games two score entries disagree on, including games only one has."""
    return [
        i
        for i in range(max(len(a), len(b)))
        if i >= len(a)
        or i >= len(b)
        or a[i]['winner_id'] != b[i]['winner_id']
        or a[i]['balls_remaining'] != b[i]['balls_remaining']
    ]


def would_be_voided(a: list[dict], b: list[dict]) -> bool:
    """Whether the rules void a match with these scores: they disagree on who won one game."""
    different = differing_games(a, b)
    return (
        len(a) == len(b)
        and len(different) == 1
        and a[different[0]]['winner_id'] != b[different[0]]['winner_id']
    )


def settle_mismatch(
    session: Session, match: Match, submissions: list[MatchScoreSubmission], outbox: Outbox
) -> str:
    """Settle a mismatch the players didn't sort out in time. Returns the outcome."""
    match.disputed_at = datetime.utcnow()
    player1 = session.get(Player, match.player1_id)
    player2 = session.get(Player, match.player2_id)
    week_start, _ = match_week_bounds(match.scheduled_date)
    week = f'{week_start:%B} {week_start.day}'
    players = [match.player1_id, match.player2_id]
    about = f'your match against each other the week of {week}'

    if len(submissions) == 2:
        first, second = submissions
        a, b = json.loads(first.games_json), json.loads(second.games_json)
        different = differing_games(a, b)
        if len(a) == len(b) and len(different) == 1:
            i = different[0]
            if a[i]['winner_id'] == b[i]['winner_id']:
                closer = first if a[i]['balls_remaining'] <= b[i]['balls_remaining'] else second
                balls = min(a[i]['balls_remaining'], b[i]['balls_remaining'])
                accept_submission(session, match, closer.submission_id)
                match.dispute_outcome = 'adjusted'
                session.add(match)
                post_message(
                    session,
                    f'Score settled: {full_name(player1)} vs {full_name(player2)}',
                    f'The scores for {about} only differed in how many balls were left in game '
                    f'{i + 1}. Under the league rules the closer score was used: {balls} '
                    f'{"ball" if balls == 1 else "balls"} left.',
                    players,
                )
                return 'adjusted'

            void_match(session, match)
            match.dispute_outcome = 'voided'
            session.add(match)
            bye_if_forfeited(session, match)
            reason = f'Disagreed on who won a game in match #{match.match_id}'
            for player_id in players:
                give_strike(session, player_id, reason, outbox, match_id=match.match_id)

            # Written last, because a third strike can turn the match into a bye
            has_bye = session.get(Player, match.player1_id) if match.is_bye else None
            league_session = (
                session.get(LeagueSession, match.session_id) if match.session_id else None
            )
            ended = league_session is not None and not league_session.active
            bye_note = (
                f' It counts as a bye for {plain(full_name(has_bye))}, because their opponent has '
                'forfeited the rest of the session.'
                if has_bye
                else ''
            )
            post_message(
                session,
                f'Match voided: {full_name(player1)} vs {full_name(player2)}',
                f"The scores for {about} disagreed on who won game {i + 1}, and it wasn't sorted "
                'out within 24 hours. Under the league rules the match is voided and you each '
                f'get a strike.{bye_note}\n\nIf you think this is a mistake, message the league admin.',
                players,
            )
            outbox.email_admins(
                session,
                f'Match voided: {full_name(player1)} vs {full_name(player2)} - CSOPL',
                f'{plain(full_name(player1))} and {plain(full_name(player2))} disagreed on who won game '
                f'{i + 1} of match #{match.match_id}, the week of {week}. It was voided and they '
                f'each got a strike.{bye_note}\n\nTo overturn it, '
                + (
                    f'{"make the session active again, then " if ended else ""}'
                    "remove strikes from the player's page until they're back in the session. Then "
                    "open the match from the dashboard, where you can use either player's score."
                    if has_bye
                    else "open the match from the dashboard: you can use either player's score, "
                    "and remove a strike from the player's page."
                ),
            )
            return 'voided'

    # Too different to settle by the rules: the admin decides
    for submission in submissions:
        submission.status = 'disputed'
        session.add(submission)
    match.score_status = 'disputed'
    match.dispute_outcome = 'admin'
    session.add(match)
    post_message(
        session,
        f'Score dispute: {full_name(player1)} vs {full_name(player2)}',
        f"The scores for {about} still don't match after 24 hours, so the league admin will "
        'settle it.',
        players,
    )
    return 'admin'
