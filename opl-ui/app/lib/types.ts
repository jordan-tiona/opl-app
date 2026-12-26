export interface Player {
    player_id: number
    first_name: string
    last_name: string
    rating: number
    games_played: number
    phone: string
    email: string
    email_notifications: boolean
    match_reminders: boolean
    /** The names on their own payment accounts. Blank for other players, who can't see them. */
    cashapp_name: string
    venmo_name: string
    zelle_name: string
    deleted: boolean
}

export interface Match {
    match_id: number
    session_id: number | null
    division_id: number
    player1_id: number
    player2_id: number | null
    is_bye: boolean
    is_weekly: boolean
    player1_rating: number
    player2_rating: number | null
    player1_weight: number
    player2_weight: number | null
    race: number
    scheduled_date: string
    completed: boolean
    incompleted: boolean
    winner_id: number | null
    loser_id: number | null
    deleted: boolean
    score_status: 'pending' | 'confirmed' | 'needs_review' | 'disputed' | null
    /** When the players' scores first didn't match */
    mismatched_at: string | null
    /** When it went to the admin, because the players didn't agree in time */
    disputed_at: string | null
    /** How a dispute was settled: by the rules ("adjusted" or "voided"), or by the admin */
    dispute_outcome: 'adjusted' | 'voided' | 'admin' | null
    /** The player who forfeited the session or left the league, making this a bye for the other player */
    forfeited_by_player_id: number | null
    /** The strike they got, when it's a bye only because they missed this match */
    no_show_strike_id: number | null
}

/** A match a player says the other one didn't answer about or show up for */
export interface NoShowCase {
    match: Match
    /** Two when they each blame the other */
    reports: { reporter_id: number; note: string; created_at: string }[]
}

/** Players in a division with no matches left, when the others there still have some */
export interface UnscheduledPlayers {
    session_id: number
    session_name: string
    division_id: number
    division_name: string
    player_names: string[]
}

export type NoShowDecision =
    | { outcome: 'no_show'; absent_player_id: number }
    | { outcome: 'not_played' | 'dismissed' }

export interface MatchScoreSubmission {
    submission_id: number
    match_id: number
    submitted_by_player_id: number
    games_json: string
    submitted_at: string
    needs_review_since: string | null
    status: 'pending' | 'confirmed' | 'needs_review' | 'disputed' | 'rejected'
}

export interface ScoreSubmissionResponse {
    my_submission: MatchScoreSubmission | null
    /** True as soon as the opponent has submitted, even before their games are revealed */
    opponent_submitted: boolean
    /** Only populated once both players have submitted */
    opponent_submission: MatchScoreSubmission | null
}

export interface Payment {
    payment_id: number
    match_id: number
    player_id: number
    amount: number
    payment_method: string | null
    player_confirmed_at: string | null
    admin_confirmed_at: string | null
    status: 'unpaid' | 'player_pending' | 'confirmed'
}

/** Dues a player says they sent, waiting for an admin to confirm. */
export interface PendingPayment {
    match_id: number
    player_id: number
    opponent_id: number | null
    scheduled_date: string
    amount: number
    payment_method: string | null
    player_confirmed_at: string | null
}

/**
 * "player_pending" is waiting for an admin to confirm it. With "waived" there's nothing to pay, and
 * nothing to cover their last two matches either.
 */
export type BuyInStatus = 'unpaid' | 'player_pending' | 'confirmed' | 'waived'

/** What a new player pays to join, for their dues for their last two matches. */
export interface MyBuyIn {
    /** Null if they aren't in a session yet. It's for the first one they play in. */
    session_id: number | null
    session_name: string | null
    amount: number
    status: BuyInStatus
    payment_method: string | null
    /** Null once it's past */
    due_date: string | null
}

/** Where a new player stands with their buy-in, for admins. */
export interface PlayerBuyIn {
    /** Null if they aren't in a session yet */
    session_id: number | null
    player_id: number
    player_name: string
    amount: number
    status: BuyInStatus
    payment_method: string | null
    player_confirmed_at: string | null
}

export interface PendingBuyIn extends PlayerBuyIn {
    session_name: string | null
}

/** Accounts to send dues to; null means the method is not offered. */
export interface PaymentMethods {
    cashapp: string | null
    venmo: string | null
    zelle: string | null
}

export interface Game {
    game_id: number
    match_id: number
    winner_id: number
    loser_id: number
    winner_rating: number
    loser_rating: number
    winner_rating_change: number
    loser_rating_change: number
    balls_remaining: number
    played_date: string
}

export interface GameInput {
    winner_id: number
    loser_id: number
    balls_remaining: number
}

export interface ScheduleInput {
    session_id: number
    start_date: string
    /** How many weeks the session lasts */
    weeks?: number
    double?: boolean
    race?: number
    /** From a preview, to schedule exactly what it showed */
    seed?: number
    fingerprint?: string
    /** Email each player their matches */
    send_email?: boolean
    /** Players to leave out, because they haven't paid their buy-in */
    excluded_player_ids?: number[]
    /** Only these divisions get a new schedule. Without it, all of the session's do. */
    division_ids?: number[]
}

export type PreviewMatch = Pick<
    Match,
    'division_id' | 'player1_id' | 'player2_id' | 'is_bye' | 'is_weekly' | 'scheduled_date'
> & {
    player1_name: string
    player2_name: string | null
    /** Counted from the session's first match */
    week: number
}

/** A schedule that isn't saved yet */
export interface SchedulePreview {
    /** One without enough players has no matches */
    divisions: Pick<Division, 'division_id' | 'name'>[]
    matches: PreviewMatch[]
    /** How many unplayed matches it would replace */
    replaced: number
    /** How many players could be emailed their matches */
    emails: number
    /** New players whose buy-in isn't confirmed, the ones left out too */
    unpaid: { player_id: number; name: string; status: BuyInStatus }[]
    seed: number
    fingerprint: string
}

export type PlayerInput = Omit<
    Player,
    'player_id' | 'deleted' | 'cashapp_name' | 'venmo_name' | 'zelle_name'
>

export interface Division {
    division_id: number
    name: string
    day_of_week: number | null
    active: boolean
    deleted: boolean
}

export type DivisionInput = Omit<Division, 'division_id' | 'deleted'>
export type DivisionUpdateInput = DivisionInput & { update_existing_matches?: boolean }

export interface Session {
    session_id: number
    name: string
    start_date: string | null
    end_date: string | null
    match_time: string | null
    dues: number
    active: boolean
    deleted: boolean
    /** The divisions that play in it */
    division_ids: number[]
}

export interface SessionListParams {
    active?: boolean
    /** Deleted sessions too, to describe the matches that were played in them */
    include_deleted?: boolean
}

export type SessionInput = Omit<Session, 'session_id' | 'start_date' | 'end_date' | 'deleted'>
export type SessionUpdateInput = SessionInput & { update_existing_matches?: boolean }

/** The API lists these in standings order, with ties already broken. */
export interface PlayerScore {
    player_id: number
    score: number
    /** Matches, not games */
    wins: number
    losses: number
    /** Byes so far, and the points they added to score */
    byes: number
    bye_points: number
}

/** One division's final standings in a session, best first. Names are included, because the
 * division and its players may have been deleted since. */
export interface DivisionStandings {
    division_id: number
    division_name: string
    standings: (PlayerScore & { first_name: string; last_name: string })[]
}

export interface Message {
    message_id: number
    subject: string
    body: string
    sender_id: number
    recipient_type: 'player' | 'division' | 'league'
    recipient_id: number | null
    created_at: string
    is_read: boolean
}

export interface MessageInput {
    subject: string
    body: string
    recipient_type: 'player' | 'division' | 'league'
    recipient_id?: number | null
    player_ids?: number[]
    send_email?: boolean
}

export interface MatchMessage {
    message_id: number
    sender_id: number
    body: string
    created_at: string
}

/** The chat between the two players in a match. */
export interface MatchChat {
    match_id: number
    scheduled_date: string
    players: { player_id: number; name: string }[]
    is_open: boolean
    messages: MatchMessage[]
}

export interface MatchChatSummary {
    match_id: number
    scheduled_date: string
    opponent_name: string
    last_message: string
    last_message_at: string
    unread_count: number
}

/** One kind of email, from the link at the bottom of it. */
export interface EmailPreference {
    kind: 'notifications' | 'reminders'
    subscribed: boolean
}

export interface User {
    user_id: number
    email: string
    google_id: string | null
    name: string | null
    picture: string | null
    is_admin: boolean
    player_id: number | null
    /** When they last agreed to the league rules */
    rules_accepted_at: string | null
}

export interface Strike {
    strike_id: number
    player_id: number
    match_id: number | null
    reason: string
    given_at: string
    /** null when the league gave it automatically */
    given_by_user_id: number | null
    removed_at: string | null
    expires_at: string
    active: boolean
}

/** How often a player's scores have been in question. Admins only. */
export interface PlayerRecord {
    player_id: number
    /** Scores that didn't match at first, which the players then sorted out */
    mismatches: number
    /** Scores the players couldn't agree on, which went to the admin */
    disputes: number
    /** Newest first, including expired and removed ones */
    strikes: Strike[]
}

export interface DisputeResolution {
    /** The player's score to use, or null to void the match */
    submission_id: number | null
    strike_player_ids: number[]
}

/** A player out of the rest of a session for their third strike */
export interface Forfeit {
    forfeit_id: number
    player_id: number
    session_id: number
    strike_id: number | null
    created_at: string
    reversed_at: string | null
}
