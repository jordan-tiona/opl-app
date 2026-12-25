"""Admin scoring and rescoring, and what they do to ratings."""

from datetime import timedelta

import pytest
from sqlmodel import select

from models import Game
from tests.conftest import games
from utils import calculate_rating_change


def test_scoring_updates_ratings_game_by_game(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    match = league.match(alice, bob)

    response = league.admin_score(match, games((alice, bob, 3), (alice, bob, 2), (alice, bob, 1)))

    assert response.status_code == 200
    assert response.json()['completed'] is True
    assert response.json()['winner_id'] == alice.player_id
    assert response.json()['loser_id'] == bob.player_id
    # 23+3, then 21+2, then 20+1, as each game adds experience
    assert (alice.rating, bob.rating) == (670, 530)
    assert (alice.games_played, bob.games_played) == (3, 3)

    rows = league.session.exec(select(Game).order_by(Game.game_id)).all()
    assert [g.winner_rating for g in rows] == [600, 626, 649]
    assert [g.winner_rating_change for g in rows] == [26, 23, 21]


def test_player_two_can_win(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    match = league.match(alice, bob)
    league.admin_score(match, games((alice, bob, 1), *[(bob, alice, 1)] * 3))
    assert (match.winner_id, match.loser_id) == (bob.player_id, alice.player_id)


@pytest.mark.parametrize('scored_by', ['admin', 'players', 'players, with dues'])
def test_weights_are_final_once_the_week_starts(league, scored_by):
    alice, bob = league.player('Alice'), league.player('Bob')
    match = league.match(alice, bob, league.paid if 'dues' in scored_by else league.free)
    next_week = league.match(bob, alice, scheduled_date=match.scheduled_date + timedelta(weeks=1))

    def set_rating(rating):
        url = f'/players/{alice.player_id}/'
        assert league.call('PUT', url, league.admin, {'rating': rating}).status_code == 200

    set_rating(800)
    assert (match.player1_weight, match.player2_weight) == (8, 8)
    assert (next_week.player1_weight, next_week.player2_weight) == (6, 9)
    assert next_week.player2_rating == 800

    result = games(*[(alice, bob, 8)] * 3)
    if scored_by == 'admin':
        league.admin_score(match, result)
    else:
        for player in (alice, bob):
            assert league.submit(match, player, result).status_code == 200
    if 'dues' in scored_by:
        assert match.completed is False
        set_rating(900)
        for player in (alice, bob):
            league.pay(match, player)
            league.confirm_payment(match, player)

    assert match.completed is True
    assert (match.player1_weight, match.player2_weight) == (8, 8)
    # The rating is still the one they had when it was completed
    assert match.player1_rating == (900 if 'dues' in scored_by else 800)


@pytest.mark.parametrize(('alice_wins', 'bob_wins'), [(0, 0), (2, 1), (4, 0), (3, 3), (2, 2)])
def test_rejects_results_that_are_not_a_race_to_three(league, alice_wins, bob_wins):
    alice, bob = league.player('Alice'), league.player('Bob')
    match = league.match(alice, bob)
    result = games(*[(alice, bob, 1)] * alice_wins, *[(bob, alice, 1)] * bob_wins)

    assert league.admin_score(match, result).status_code == 400
    assert match.completed is False
    assert (alice.rating, bob.rating) == (600, 600)


@pytest.mark.parametrize(
    ('balls', 'status'), [(-500, 422), (0, 422), (1, 200), (9, 200), (10, 400), (500, 400)]
)
def test_balls_remaining_must_be_possible(league, balls, status):
    """They go straight into the ratings, so a made-up number could set them to anything."""
    # 9-6, and scores go down to -3
    alice, bob = league.player('Alice', rating=800), league.player('Bob')
    result = games(*[(alice, bob, 1)] * 2, (alice, bob, balls))

    match = league.match(alice, bob)
    assert league.submit(match, bob, result).status_code == status
    assert match.score_status == ('pending' if status == 200 else None)

    assert league.admin_score(match, result).status_code == status
    assert match.completed is (status == 200)

    url = f'/matches/{match.match_id}/rescore/'
    if status == 200:
        assert league.call('PUT', url, league.admin, result).status_code == 200
    else:
        league.admin_score(match, games(*[(alice, bob, 1)] * 3))
        assert league.call('PUT', url, league.admin, result).status_code == status


def test_uses_the_race_set_on_the_match(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    match = league.match(alice, bob, race=5)
    assert league.admin_score(match, games(*[(alice, bob, 1)] * 3)).status_code == 400
    assert league.admin_score(match, games(*[(alice, bob, 1)] * 5)).status_code == 200


@pytest.mark.parametrize('scored_by', ['admin', 'players'])
def test_ratings_use_the_losers_weight_in_the_match(league, scored_by):
    alice, bob = league.player('Alice', rating=820), league.player('Bob', rating=600)
    match = league.match(alice, bob)
    assert (match.player1_weight, match.player2_weight) == (10, 6)
    result = games((alice, bob, 3), (bob, alice, 5), (alice, bob, 6), (alice, bob, 1))

    if scored_by == 'admin':
        league.admin_score(match, result)
    else:
        for player in (alice, bob):
            assert league.submit(match, player, result).status_code == 200

    rows = league.session.exec(select(Game).order_by(Game.game_id)).all()
    # Without the 23, 21, 20 and 19 for how new they are: 3 of 6, 5 of 10, 6 of 6 and 1 of 6
    base = [23, 21, 20, 19]
    assert [g.winner_rating_change - b for g, b in zip(rows, base, strict=True)] == [4, 4, 8, 1]
    assert [-g.loser_rating_change - b for g, b in zip(rows, base, strict=True)] == [4, 4, 8, 1]


def test_rescore_replays_later_matches(league):
    """Rescoring must leave ratings as if the right score was entered first."""
    alice, bob, cara = (league.player(n) for n in ('Alice', 'Bob', 'Cara'))
    first = league.match(alice, bob, player1_weight=9, player2_weight=6)
    second = league.match(alice, cara, player1_weight=5, player2_weight=11)

    league.admin_score(first, games(*[(bob, alice, 4)] * 3))
    for game in league.session.exec(select(Game)).all():
        game.played_date -= timedelta(days=7)
        league.session.add(game)
    league.session.commit()
    later = [(cara, alice, 2), (alice, cara, 5), (alice, cara, 1), (alice, cara, 3)]
    league.admin_score(second, games(*later))

    corrected = [(alice, bob, 4), (bob, alice, 1), (alice, bob, 2), (alice, bob, 3)]
    url = f'/matches/{first.match_id}/rescore/'
    response = league.call('PUT', url, league.admin, games(*corrected))
    assert response.status_code == 200
    assert response.json()['winner_id'] == alice.player_id

    expected = {p.player_id: [600, 0] for p in (alice, bob, cara)}
    weights = [{'Alice': 9, 'Bob': 6}] * len(corrected) + [{'Alice': 5, 'Cara': 11}] * len(later)
    for (winner, loser, balls), weight in zip(corrected + later, weights, strict=True):
        w, l = expected[winner.player_id], expected[loser.player_id]  # noqa: E741
        up, down = calculate_rating_change(w[1], l[1], balls, weight[loser.first_name])
        w[0], l[0] = w[0] + up, l[0] + down
        w[1], l[1] = w[1] + 1, l[1] + 1
    actual = {p.player_id: [p.rating, p.games_played] for p in (alice, bob, cara)}
    assert actual == expected


def test_rescoring_only_changes_the_ratings_of_the_matchs_players(league):
    alice, bob, cara, dan = (league.player(n) for n in ('Alice', 'Bob', 'Cara', 'Dan'))
    first = league.match(alice, bob)
    score = games(*[(alice, bob, 2)] * 3)
    league.admin_score(first, score)
    # Cara plays Alice, and then has other matches
    for winner, loser in ((cara, alice), (cara, dan), (dan, cara), (bob, dan)):
        league.admin_score(league.match(winner, loser), games(*[(winner, loser, 4)] * 3))

    def ratings(*players):
        return [(p.rating, p.games_played) for p in players]

    def changes():
        return league.session.exec(
            select(
                Game.winner_rating,
                Game.winner_rating_change,
                Game.loser_rating,
                Game.loser_rating_change,
            )
            .where(Game.match_id != first.match_id)
            .order_by(Game.game_id)
        ).all()

    before, before_changes = ratings(alice, bob, cara, dan), changes()
    url = f'/matches/{first.match_id}/rescore/'
    assert league.call('PUT', url, league.admin, score).status_code == 200
    assert ratings(alice, bob, cara, dan) == before
    assert changes() == before_changes

    # A game more, so the two of them had more experience in the later ones
    corrected = games((bob, alice, 1), *[(alice, bob, 2)] * 3)
    assert league.call('PUT', url, league.admin, corrected).status_code == 200
    assert ratings(cara, dan) == before[2:]
    assert ratings(alice, bob) != before[:2]


def test_only_unplayed_matches_can_be_deleted(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    played, unplayed = league.match(alice, bob), league.match(alice, bob)
    league.admin_score(played, games(*[(alice, bob, 1)] * 3))

    def delete(match):
        return league.call('DELETE', f'/matches/{match.match_id}/', league.admin).status_code

    assert (delete(played), played.deleted) == (400, False)
    assert (delete(unplayed), unplayed.deleted) == (200, True)
    assert delete(unplayed) == 404


def test_rescore_needs_a_completed_match(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    match = league.match(alice, bob)
    url = f'/matches/{match.match_id}/rescore/'
    response = league.call('PUT', url, league.admin, games(*[(alice, bob, 1)] * 3))
    assert response.status_code == 400


def test_scoring_updates_ratings_shown_on_upcoming_matches(league):
    alice, bob, cara = (league.player(n) for n in ('Alice', 'Bob', 'Cara'))
    match = league.match(alice, bob)
    upcoming = league.match(cara, alice, scheduled_date=match.scheduled_date + timedelta(weeks=1))
    league.admin_score(match, games(*[(alice, bob, 1)] * 3))
    assert upcoming.player2_rating == alice.rating == 667
    assert (upcoming.player1_weight, upcoming.player2_weight) == (7, 8)


def test_rescoring_updates_ratings_shown_on_upcoming_matches(league):
    alice, bob, cara = (league.player(n) for n in ('Alice', 'Bob', 'Cara'))
    match = league.match(alice, bob)
    league.admin_score(match, games(*[(alice, bob, 1)] * 3))
    upcoming = league.match(cara, alice, scheduled_date=match.scheduled_date + timedelta(weeks=1))
    url = f'/matches/{match.match_id}/rescore/'
    league.call('PUT', url, league.admin, games(*[(bob, alice, 1)] * 3))
    assert upcoming.player2_rating == alice.rating


def test_scoring_twice_does_not_count_twice(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    match = league.match(alice, bob)
    result = games(*[(alice, bob, 1)] * 3)
    league.admin_score(match, result)
    assert league.admin_score(match, result).status_code == 400
    assert alice.games_played == 3


def test_rejects_games_by_players_outside_the_match(league):
    alice, bob, cara = (league.player(n) for n in ('Alice', 'Bob', 'Cara'))
    match = league.match(alice, bob)
    outsiders = games(*[(cara, bob, 1)] * 3)
    assert league.admin_score(match, outsiders).status_code == 400

    league.admin_score(match, games(*[(alice, bob, 1)] * 3))
    url = f'/matches/{match.match_id}/rescore/'
    assert league.call('PUT', url, league.admin, outsiders).status_code == 400


def test_scoring_leaves_upcoming_byes_alone(league):
    alice, bob = league.player('Alice'), league.player('Bob')
    match = league.match(alice, bob)
    bye = league.match(alice, None, scheduled_date=match.scheduled_date + timedelta(weeks=1))
    assert league.admin_score(match, games(*[(alice, bob, 1)] * 3)).status_code == 200
    assert bye.player1_rating == alice.rating
    assert bye.player2_rating is None
