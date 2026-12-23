import os

# Set before any app import: opl-api/.env must never decide what tests run
# against, because its DATABASE_URL may point at a deployed database.
os.environ['DATABASE_URL'] = 'sqlite://'
os.environ['JWT_SECRET'] = 'test-secret-that-is-at-least-32-bytes'
os.environ['OPL_GOOGLE_CLIENT_ID'] = 'test-client-id'
os.environ['DEMO_MODE'] = ''
os.environ['AUTO_CONFIRM_SCORES'] = ''

from datetime import datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, create_engine, select

from main import app
from models import Division, DivisionPlayer, Match, Player, SessionDivision, User
from models import Session as LeagueSession
from services.auth import create_jwt, get_current_user, require_admin
from services.database import get_session
from services.scoring import LEAGUE_TZ
from utils import get_match_weight


@pytest.fixture
def session():
    engine = create_engine(
        'sqlite://',
        connect_args={'check_same_thread': False},
        poolclass=StaticPool,
    )
    SQLModel.metadata.create_all(engine)
    with Session(engine) as s:
        yield s


@pytest.fixture
def test_user(session):
    user = User(email='test@example.com', name='Test User', is_admin=True)
    session.add(user)
    session.commit()
    session.refresh(user)
    return user


@pytest.fixture
def client(session, test_user):
    def get_test_session():
        yield session

    app.dependency_overrides[get_session] = get_test_session
    app.dependency_overrides[get_current_user] = lambda: test_user
    app.dependency_overrides[require_admin] = lambda: test_user

    with TestClient(app) as c:
        yield c

    app.dependency_overrides.clear()


@pytest.fixture
def sample_division(session):
    division = Division(
        name='Division A',
    )
    session.add(division)
    session.commit()
    session.refresh(division)
    return division


@pytest.fixture
def sample_players(session, sample_division):
    players = [
        Player(
            first_name='Alice',
            last_name='Smith',
            rating=700,
            games_played=10,
            phone='555-0001',
            email='alice@example.com',
        ),
        Player(
            first_name='Bob',
            last_name='Jones',
            rating=600,
            games_played=5,
            phone='555-0002',
            email='bob@example.com',
        ),
        Player(
            first_name='Charlie',
            last_name='Brown',
            rating=550,
            games_played=3,
            phone='555-0003',
            email='charlie@example.com',
        ),
        Player(
            first_name='Diana',
            last_name='Prince',
            rating=800,
            games_played=20,
            phone='555-0004',
            email='diana@example.com',
        ),
    ]
    session.add_all(players)
    session.commit()
    for p in players:
        session.refresh(p)

    # Add players to the division
    for p in players:
        session.add(DivisionPlayer(division_id=sample_division.division_id, player_id=p.player_id))
    session.commit()

    return players


class League:
    """Builds league data and calls the API as a given user, with real tokens."""

    def __init__(self, session, client):
        self.session = session
        self.client = client
        self.admin = self._save(User(email='admin@csopl.com', is_admin=True))
        self.division = self._save(Division(name='Tuesday', day_of_week=1))
        self.free = self._save(LeagueSession(name='No dues', dues=0))
        self.paid = self._save(LeagueSession(name='With dues', dues=10))
        for league_session in (self.free, self.paid):
            self._save(
                SessionDivision(
                    session_id=league_session.session_id, division_id=self.division.division_id
                )
            )

    def _save(self, row):
        self.session.add(row)
        self.session.commit()
        self.session.refresh(row)
        return row

    def player(self, name, rating=600, games_played=0):
        """Create a player in the division, with a linked user account."""
        player = self._save(
            Player(
                first_name=name,
                last_name='Test',
                rating=rating,
                games_played=games_played,
                phone='555-0000',
                email=f'{name.lower()}@example.com',
            )
        )
        self._save(User(email=player.email, player_id=player.player_id))
        self._save(
            DivisionPlayer(division_id=self.division.division_id, player_id=player.player_id)
        )
        return player

    def match(self, player1, player2, league_session=None, **fields):
        weights = get_match_weight(player1.rating, player2.rating) if player2 else (0, None)
        values = {
            'session_id': (league_session or self.free).session_id,
            'division_id': self.division.division_id,
            'player1_id': player1.player_id,
            'player2_id': player2.player_id if player2 else None,
            'player1_rating': player1.rating,
            'player2_rating': player2.rating if player2 else None,
            'player1_weight': weights[0],
            'player2_weight': weights[1],
            'is_bye': player2 is None,
            'scheduled_date': datetime.now(LEAGUE_TZ).replace(tzinfo=None),
            'completed': False,
        }
        return self._save(Match(**{**values, **fields}))

    def headers(self, who):
        """who is a Player, a User, or None for an anonymous request."""
        if who is None:
            return {}
        user = who
        if isinstance(who, Player):
            user = self.session.exec(select(User).where(User.player_id == who.player_id)).one()
        return {'Authorization': f'Bearer {create_jwt(user)}'}

    def call(self, method, url, who, json=None):
        return self.client.request(method, url, headers=self.headers(who), json=json)

    def submit(self, match, who, result):
        return self.call('POST', f'/matches/{match.match_id}/score/', who, result)

    def admin_score(self, match, result):
        return self.call('PUT', f'/matches/{match.match_id}/', self.admin, result)

    def pay(self, match, who):
        body = {'payment_method': 'venmo'}
        return self.call('POST', f'/payments/{match.match_id}/', who, body)

    def confirm_payment(self, match, player):
        url = f'/payments/{match.match_id}/{player.player_id}/confirm/'
        return self.call('PATCH', url, self.admin)


@pytest.fixture
def league(session):
    def get_test_session():
        yield session

    app.dependency_overrides[get_session] = get_test_session
    with TestClient(app, raise_server_exceptions=False) as c:
        yield League(session, c)
    app.dependency_overrides.clear()


def games(*results):
    """Build a score payload from (winner, loser, balls_remaining) tuples."""
    return [
        {
            'winner_id': winner.player_id,
            'loser_id': loser.player_id,
            'balls_remaining': balls,
        }
        for winner, loser, balls in results
    ]
