import type { SessionListParams } from '~/lib'

export const queryKeys = {
    players: ['players'] as const,
    allPlayers: ['players', 'all'] as const,
    player: (id: number) => ['players', id] as const,
    playerRecord: (id: number) => ['players', id, 'record'] as const,
    matches: (params: {
        start_date?: string
        end_date?: string
        player_id?: number
        session_id?: number
        division_id?: number
        completed?: boolean
    }) => ['matches', params] as const,
    match: (id: number) => ['matches', id] as const,
    matchesToSettle: ['matches', 'to-settle'] as const,
    matchesNotPlayed: ['matches', 'not-played'] as const,
    games: (matchId: number) => ['games', matchId] as const,
    divisions: ['divisions'] as const,
    division: (id: number) => ['divisions', id] as const,
    divisionPlayers: (divisionId: number) => ['divisions', divisionId, 'players'] as const,
    playerDivisions: (playerId: number) => ['players', playerId, 'divisions'] as const,
    sessions: ['sessions'] as const,
    sessionList: (params?: SessionListParams) => ['sessions', 'list', params ?? {}] as const,
    unscheduledPlayers: ['sessions', 'unscheduled'] as const,
    session: (id: number) => ['sessions', id] as const,
    sessionForfeits: (id: number) => ['sessions', id, 'forfeits'] as const,
    sessionStandings: (id: number) => ['sessions', id, 'standings'] as const,
    scores: (sessionId: number) => ['scores', sessionId] as const,
    messages: ['messages'] as const,
    message: (id: number) => ['messages', id] as const,
    matchChats: ['match-chats'] as const,
    matchChat: (matchId: number) => ['match-chats', matchId] as const,
    scoreSubmission: (matchId: number) => ['score-submission', matchId] as const,
    matchSubmissions: (matchId: number) => ['score-submission', matchId, 'both'] as const,
    paymentMethods: ['payments', 'methods'] as const,
    pendingPayments: ['payments', 'pending'] as const,
    payments: (matchId: number) => ['payments', matchId] as const,
    playerPayments: (playerId: number) => ['payments', 'player', playerId] as const,
    buyIns: ['buy-ins'] as const,
    myBuyIn: ['buy-ins', 'mine'] as const,
    pendingBuyIns: ['buy-ins', 'pending'] as const,
    sessionBuyIns: (sessionId: number | null) => ['buy-ins', 'session', sessionId] as const,
    noShows: ['no-shows'] as const,
    myNoShows: ['no-shows', 'mine'] as const,
    noShowCases: ['no-shows', 'open'] as const,
    emailPreference: (token: string) => ['email-preference', token] as const,
}
