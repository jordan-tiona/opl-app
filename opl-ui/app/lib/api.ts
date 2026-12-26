import { env } from './env'
import type {
    UnscheduledPlayers,
    Player,
    PlayerBuyIn,
    PlayerInput,
    Match,
    MatchScoreSubmission,
    ScoreSubmissionResponse,
    Payment,
    MyBuyIn,
    NoShowCase,
    NoShowDecision,
    PaymentMethods,
    PendingBuyIn,
    PendingPayment,
    Game,
    GameInput,
    ScheduleInput,
    SchedulePreview,
    Division,
    DivisionInput,
    DivisionUpdateInput,
    Session,
    SessionInput,
    SessionListParams,
    SessionUpdateInput,
    PlayerScore,
    User,
    Message,
    MessageInput,
    MatchChat,
    MatchChatSummary,
    MatchMessage,
    EmailPreference,
    DisputeResolution,
    DivisionStandings,
    Forfeit,
    PlayerRecord,
    Strike,
} from './types'


const API_BASE = env.VITE_API_BASE_URL ?? 'http://localhost:8000'
const STORAGE_KEY = 'opl_auth_token'

function getAuthHeaders(): Record<string, string> {
    const token = localStorage.getItem(STORAGE_KEY)

    return token ? { Authorization: `Bearer ${token}` } : {}
}

async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {
    const response = await fetch(url, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...getAuthHeaders(),
            ...options?.headers,
        },
    }).catch(() => {
        throw new Error("Couldn't reach the server. Check your connection and try again.")
    })

    if (!response.ok) {
        const body = await response.json().catch(() => null)

        // Only treat as session expiry for non-auth endpoints
        if (response.status === 401 && !url.includes('/auth/')) {
            localStorage.removeItem(STORAGE_KEY)
            window.dispatchEvent(new Event('auth:expired'))
        }

        // Validation errors come as a list, one entry per field
        const detail = Array.isArray(body?.detail) ? body.detail[0]?.msg : body?.detail
        const err = new Error(detail ?? `API error: ${response.status} ${response.statusText}`) as Error & { status: number }

        err.status = response.status
        throw err
    }

    return response.json()
}

export const api = {
    auth: {
        login: (credential: string): Promise<{ token: string; user: User }> =>
            fetchJson(`${API_BASE}/auth/login`, {
                method: 'POST',
                body: JSON.stringify({ credential }),
            }),

        me: (): Promise<User> => fetchJson(`${API_BASE}/auth/me`),

        acceptRules: (): Promise<User> =>
            fetchJson(`${API_BASE}/auth/accept-rules`, { method: 'POST' }),

        demoLogin: (role: 'admin' | 'player'): Promise<{ token: string; user: User }> =>
            fetchJson(`${API_BASE}/auth/demo-login`, {
                method: 'POST',
                body: JSON.stringify({ role }),
            }),
    },

    players: {
        list: (): Promise<Player[]> => fetchJson(`${API_BASE}/players/`),

        /** Removed players too, to name them in their matches */
        listAll: (): Promise<Player[]> => fetchJson(`${API_BASE}/players/?include_deleted=true`),

        get: (id: number): Promise<Player> => fetchJson(`${API_BASE}/players/${id}/`),

        /** Score mismatches, disputes and strikes. Admins only. */
        record: (id: number): Promise<PlayerRecord> => fetchJson(`${API_BASE}/players/${id}/record/`),

        create: (data: PlayerInput): Promise<Player> =>
            fetchJson(`${API_BASE}/players/`, {
                method: 'POST',
                body: JSON.stringify(data),
            }),

        /** Emails a player how to sign in and how the league works. Admins only. */
        welcome: (id: number): Promise<{ message: string }> =>
            fetchJson(`${API_BASE}/players/${id}/welcome/`, { method: 'POST' }),

        update: (id: number, data: Partial<Player>): Promise<Player> =>
            fetchJson(`${API_BASE}/players/${id}/`, {
                method: 'PUT',
                body: JSON.stringify(data),
            }),

        delete: (id: number): Promise<void> =>
            fetchJson(`${API_BASE}/players/${id}/`, { method: 'DELETE' }),

        getDivisions: (id: number, params?: { active?: boolean }): Promise<Division[]> => {
            const searchParams = new URLSearchParams()

            if (params?.active !== undefined) {
                searchParams.set('active', params.active.toString())
            }

            const qs = searchParams.toString()

            return fetchJson(`${API_BASE}/players/${id}/divisions/${qs ? `?${qs}` : ''}`)
        },
    },

    matches: {
        /** Matches waiting on the admin, in any session */
        toSettle: (): Promise<Match[]> => fetchJson(`${API_BASE}/matches/to-settle/`),

        list: (params: {
            start_date?: string
            end_date?: string
            player_id?: number
            match_id?: number
            session_id?: number
            division_id?: number
            completed?: boolean
        }): Promise<Match[]> => {
            const searchParams = new URLSearchParams()

            if (params.start_date) {
                searchParams.set('start_date', params.start_date)
            }

            if (params.end_date) {
                searchParams.set('end_date', params.end_date)
            }

            if (params.player_id) {
                searchParams.set('player_id', params.player_id.toString())
            }

            if (params.match_id) {
                searchParams.set('match_id', params.match_id.toString())
            }

            if (params.session_id) {
                searchParams.set('session_id', params.session_id.toString())
            }

            if (params.division_id) {
                searchParams.set('division_id', params.division_id.toString())
            }

            if (params.completed !== undefined) {
                searchParams.set('completed', params.completed.toString())
            }

            return fetchJson(`${API_BASE}/matches/?${searchParams.toString()}`)
        },

        get: (id: number): Promise<Match[]> => fetchJson(`${API_BASE}/matches/?match_id=${id}`),

        create: (data: Omit<Match, 'match_id'>): Promise<Match> =>
            fetchJson(`${API_BASE}/matches/`, {
                method: 'POST',
                body: JSON.stringify(data),
            }),

        complete: (id: number, games: GameInput[]): Promise<Match> =>
            fetchJson(`${API_BASE}/matches/${id}/`, {
                method: 'PUT',
                body: JSON.stringify(games),
            }),

        rescore: (id: number, games: GameInput[]): Promise<Match> =>
            fetchJson(`${API_BASE}/matches/${id}/rescore/`, {
                method: 'PUT',
                body: JSON.stringify(games),
            }),

        previewRoundRobin: (data: ScheduleInput): Promise<SchedulePreview> => {
            // One for each item of a list
            const params = Object.entries(data).flatMap(([key, value]) =>
                [value].flat().map((item) => [key, String(item)]),
            )

            return fetchJson(
                `${API_BASE}/matches/schedule-round-robin/preview/?${new URLSearchParams(params)}`,
            )
        },

        scheduleRoundRobin: (data: ScheduleInput): Promise<Match[]> =>
            fetchJson(`${API_BASE}/matches/schedule-round-robin/`, {
                method: 'POST',
                body: JSON.stringify(data),
            }),

        markIncompleted: (id: number): Promise<Match> =>
            fetchJson(`${API_BASE}/matches/${id}/incompleted/`, { method: 'PATCH' }),

        delete: (id: number): Promise<void> =>
            fetchJson(`${API_BASE}/matches/${id}/`, { method: 'DELETE' }),

        scores: (sessionId: number, divisionId?: number): Promise<PlayerScore[]> => {
            const params = new URLSearchParams({ session_id: sessionId.toString() })

            if (divisionId !== undefined) {
                params.set('division_id', divisionId.toString())
            }

            return fetchJson(`${API_BASE}/matches/scores/?${params.toString()}`)
        },
    },

    games: {
        list: (params: { match_id?: number; player_id?: number }): Promise<Game[]> => {
            const searchParams = new URLSearchParams()

            if (params.match_id) {
                searchParams.set('match_id', params.match_id.toString())
            }

            if (params.player_id) {
                searchParams.set('player_id', params.player_id.toString())
            }

            return fetchJson(`${API_BASE}/games/?${searchParams.toString()}`)
        },
    },

    divisions: {
        list: (params?: { active?: boolean }): Promise<Division[]> => {
            const searchParams = new URLSearchParams()

            if (params?.active !== undefined) {
                searchParams.set('active', params.active.toString())
            }

            const qs = searchParams.toString()

            return fetchJson(`${API_BASE}/divisions/${qs ? `?${qs}` : ''}`)
        },

        get: (id: number): Promise<Division> => fetchJson(`${API_BASE}/divisions/${id}/`),

        create: (data: DivisionInput): Promise<Division> =>
            fetchJson(`${API_BASE}/divisions/`, {
                method: 'POST',
                body: JSON.stringify(data),
            }),

        update: (id: number, data: DivisionUpdateInput): Promise<Division> =>
            fetchJson(`${API_BASE}/divisions/${id}/`, {
                method: 'PUT',
                body: JSON.stringify(data),
            }),

        getPlayers: (divisionId: number): Promise<Player[]> =>
            fetchJson(`${API_BASE}/divisions/${divisionId}/players/`),

        addPlayer: (divisionId: number, playerId: number): Promise<void> =>
            fetchJson(`${API_BASE}/divisions/${divisionId}/players/${playerId}/`, {
                method: 'POST',
            }),

        removePlayer: (divisionId: number, playerId: number): Promise<void> =>
            fetchJson(`${API_BASE}/divisions/${divisionId}/players/${playerId}/`, {
                method: 'DELETE',
            }),

        delete: (id: number): Promise<void> =>
            fetchJson(`${API_BASE}/divisions/${id}/`, { method: 'DELETE' }),
    },

    messages: {
        list: (): Promise<Message[]> => fetchJson(`${API_BASE}/messages/`),

        get: (id: number): Promise<Message> => fetchJson(`${API_BASE}/messages/${id}/`),

        create: (data: MessageInput): Promise<Message> =>
            fetchJson(`${API_BASE}/messages/`, {
                method: 'POST',
                body: JSON.stringify(data),
            }),

        markRead: (id: number): Promise<void> =>
            fetchJson(`${API_BASE}/messages/${id}/read/`, {
                method: 'PUT',
            }),

        delete: (id: number): Promise<void> =>
            fetchJson(`${API_BASE}/messages/${id}/`, {
                method: 'DELETE',
            }),
    },

    matchChats: {
        list: (): Promise<MatchChatSummary[]> => fetchJson(`${API_BASE}/match-messages/`),

        get: (matchId: number): Promise<MatchChat> =>
            fetchJson(`${API_BASE}/match-messages/${matchId}/`),

        send: (matchId: number, body: string): Promise<MatchMessage> =>
            fetchJson(`${API_BASE}/match-messages/${matchId}/`, {
                method: 'POST',
                body: JSON.stringify({ body }),
            }),

        markRead: (matchId: number, upTo: number): Promise<void> =>
            fetchJson(`${API_BASE}/match-messages/${matchId}/read/?up_to=${upTo}`, {
                method: 'PUT',
            }),
    },

    strikes: {
        remove: (id: number): Promise<Strike> =>
            fetchJson(`${API_BASE}/strikes/${id}/`, { method: 'DELETE' }),
    },

    scoreSubmissions: {
        listForMatch: (matchId: number): Promise<MatchScoreSubmission[]> =>
            fetchJson(`${API_BASE}/matches/${matchId}/submissions/`),

        /** Settle a score the players couldn't agree on. Admins only. */
        resolve: (matchId: number, resolution: DisputeResolution): Promise<Match> =>
            fetchJson(`${API_BASE}/matches/${matchId}/resolve/`, {
                method: 'POST',
                body: JSON.stringify(resolution),
            }),

        get: (matchId: number): Promise<ScoreSubmissionResponse> =>
            fetchJson(`${API_BASE}/matches/${matchId}/score/`),

        /** Agrees to the score the opponent sent. Refused if they've changed it since. */
        accept: (matchId: number, submissionId: number): Promise<ScoreSubmissionResponse> =>
            fetchJson(`${API_BASE}/matches/${matchId}/score/${submissionId}/accept/`, {
                method: 'POST',
            }),

        submit: (matchId: number, games: GameInput[]): Promise<ScoreSubmissionResponse> =>
            fetchJson(`${API_BASE}/matches/${matchId}/score/`, {
                method: 'POST',
                body: JSON.stringify(games),
            }),
    },

    payments: {
        methods: (): Promise<PaymentMethods> => fetchJson(`${API_BASE}/payments/methods/`),

        listPending: (): Promise<PendingPayment[]> => fetchJson(`${API_BASE}/payments/pending/`),

        listForPlayer: (playerId: number): Promise<Payment[]> =>
            fetchJson(`${API_BASE}/payments/?player_id=${playerId}`),

        listForMatch: (matchId: number): Promise<Payment[]> =>
            fetchJson(`${API_BASE}/payments/${matchId}/`),

        report: (matchId: number, paymentMethod: string): Promise<Payment> =>
            fetchJson(`${API_BASE}/payments/${matchId}/`, {
                method: 'POST',
                body: JSON.stringify({ payment_method: paymentMethod }),
            }),

        confirm: (matchId: number, playerId: number): Promise<Payment> =>
            fetchJson(`${API_BASE}/payments/${matchId}/${playerId}/confirm/`, { method: 'PATCH' }),
    },

    buyIns: {
        /** The signed-in player's own, or null if there's none to pay */
        mine: (): Promise<MyBuyIn | null> => fetchJson(`${API_BASE}/buy-ins/mine/`),

        /** A session's new players, or without one, the players who aren't in a session yet */
        list: (sessionId: number | null): Promise<PlayerBuyIn[]> =>
            fetchJson(`${API_BASE}/buy-ins/${sessionId === null ? '' : `?session_id=${sessionId}`}`),

        listPending: (): Promise<PendingBuyIn[]> => fetchJson(`${API_BASE}/buy-ins/pending/`),

        report: (sessionId: number | null, paymentMethod: string): Promise<unknown> =>
            fetchJson(`${API_BASE}/buy-ins/${sessionId === null ? '' : `${sessionId}/`}`, {
                method: 'POST',
                body: JSON.stringify({ payment_method: paymentMethod }),
            }),

        confirm: (sessionId: number | null, playerId: number): Promise<unknown> =>
            fetchJson(`${API_BASE}/buy-ins/${sessionId ?? 'players'}/${playerId}/confirm/`, {
                method: 'PATCH',
            }),

        /** Lets a player join without paying, or takes that back */
        waive: (sessionId: number | null, playerId: number, waived: boolean): Promise<unknown> =>
            fetchJson(`${API_BASE}/buy-ins/${sessionId ?? 'players'}/${playerId}/waive/`, {
                method: waived ? 'PATCH' : 'DELETE',
            }),
    },

    noShows: {
        /** Matches with a report that's waiting for the admin */
        list: (): Promise<NoShowCase[]> => fetchJson(`${API_BASE}/no-shows/`),

        /** Matches whose week ended without a score, and without a report */
        notPlayed: (): Promise<Match[]> => fetchJson(`${API_BASE}/no-shows/not-played/`),

        /** The ids of the matches the signed-in player has reported */
        mine: (): Promise<number[]> => fetchJson(`${API_BASE}/no-shows/mine/`),

        report: (matchId: number, note: string): Promise<unknown> =>
            fetchJson(`${API_BASE}/no-shows/${matchId}/`, {
                method: 'POST',
                body: JSON.stringify({ note }),
            }),

        settle: (matchId: number, decision: NoShowDecision): Promise<Match> =>
            fetchJson(`${API_BASE}/no-shows/${matchId}/settle/`, {
                method: 'POST',
                body: JSON.stringify(decision),
            }),
    },

    contact: {
        submit: (data: {
            reason: string
            message: string
            recaptchaToken: string
        }): Promise<{ message: string }> =>
            fetchJson(`${API_BASE}/contact/`, {
                method: 'POST',
                body: JSON.stringify({
                    reason: data.reason,
                    message: data.message,
                    recaptcha_token: data.recaptchaToken,
                }),
            }),
    },

    join: {
        submit: (data: {
            name: string
            email: string
            phone: string
            recaptchaToken: string
        }): Promise<{ message: string }> =>
            fetchJson(`${API_BASE}/join/`, {
                method: 'POST',
                body: JSON.stringify({
                    name: data.name,
                    email: data.email,
                    phone: data.phone,
                    recaptcha_token: data.recaptchaToken,
                }),
            }),
    },

    emailPreference: {
        get: (token: string): Promise<EmailPreference> =>
            fetchJson(`${API_BASE}/unsubscribe/?token=${encodeURIComponent(token)}`),

        set: (token: string, subscribed: boolean): Promise<EmailPreference> =>
            fetchJson(`${API_BASE}/unsubscribe/`, {
                method: 'POST',
                body: JSON.stringify({ token, subscribed }),
            }),
    },

    sessions: {
        list: (params?: SessionListParams): Promise<Session[]> => {
            const searchParams = new URLSearchParams()

            if (params?.active !== undefined) {
                searchParams.set('active', params.active.toString())
            }

            if (params?.include_deleted) {
                searchParams.set('include_deleted', 'true')
            }

            const qs = searchParams.toString()

            return fetchJson(`${API_BASE}/sessions/${qs ? `?${qs}` : ''}`)
        },

        /** Players who need a new schedule to get any matches */
        unscheduled: (): Promise<UnscheduledPlayers[]> =>
            fetchJson(`${API_BASE}/sessions/unscheduled/`),

        get: (id: number): Promise<Session> => fetchJson(`${API_BASE}/sessions/${id}/`),

        /** Everyone who played in the session, by division, even ones deleted since */
        standings: (id: number): Promise<DivisionStandings[]> =>
            fetchJson(`${API_BASE}/sessions/${id}/standings/`),

        /** The players who have forfeited the rest of the session */
        forfeits: (id: number): Promise<Forfeit[]> => fetchJson(`${API_BASE}/sessions/${id}/forfeits/`),

        create: (data: SessionInput): Promise<Session> =>
            fetchJson(`${API_BASE}/sessions/`, {
                method: 'POST',
                body: JSON.stringify(data),
            }),

        update: (id: number, data: SessionUpdateInput): Promise<Session> =>
            fetchJson(`${API_BASE}/sessions/${id}/`, {
                method: 'PUT',
                body: JSON.stringify(data),
            }),

        delete: (id: number): Promise<void> =>
            fetchJson(`${API_BASE}/sessions/${id}/`, { method: 'DELETE' }),
    },
}
