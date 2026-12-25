import type { Match, Payment, Player, Session } from '~/lib'

export function createMatch(overrides: Partial<Match> = {}): Match {
    return {
        match_id: 1,
        session_id: 1,
        division_id: 1,
        player1_id: 1,
        player2_id: 2,
        is_bye: false,
        is_weekly: true,
        player1_rating: 600,
        player2_rating: 600,
        player1_weight: 8,
        player2_weight: 8,
        race: 3,
        scheduled_date: '2026-12-15T19:00:00',
        completed: false,
        incompleted: false,
        winner_id: null,
        loser_id: null,
        deleted: false,
        score_status: null,
        mismatched_at: null,
        disputed_at: null,
        dispute_outcome: null,
        forfeited_by_player_id: null,
        no_show_strike_id: null,
        ...overrides,
    }
}

export function createPlayer(overrides: Partial<Player> = {}): Player {
    return {
        player_id: 1,
        first_name: 'Sam',
        last_name: 'Keller',
        rating: 600,
        games_played: 0,
        phone: '',
        email: 'sam@example.com',
        email_notifications: true,
        match_reminders: true,
        cashapp_name: '',
        venmo_name: '',
        zelle_name: '',
        deleted: false,
        ...overrides,
    }
}

export function createPayment(overrides: Partial<Payment> = {}): Payment {
    return {
        payment_id: 1,
        match_id: 1,
        player_id: 1,
        amount: 10,
        payment_method: null,
        player_confirmed_at: null,
        admin_confirmed_at: null,
        status: 'unpaid',
        ...overrides,
    }
}

export function createSession(overrides: Partial<Session> = {}): Session {
    return {
        session_id: 1,
        name: 'Winter 2027',
        start_date: '2027-02-01',
        end_date: '2027-04-25',
        match_time: null,
        dues: 10,
        active: true,
        deleted: false,
        division_ids: [1],
        ...overrides,
    }
}
