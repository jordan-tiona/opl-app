import { jest } from '@jest/globals'
import { MemoryRouter } from 'react-router'

import type { Game, Match, MyBuyIn, Payment, PlayerScore, ScoreSubmissionResponse } from '~/lib'

let matches: Match[]
let payments: Payment[]
let games: Partial<Game>[]
let scores: Partial<PlayerScore>[]
let submission: ScoreSubmissionResponse | undefined
let startDate: string | null
const useMatchScoreSubmission = jest.fn((_matchId: number) => ({ data: submission }))

let buyIn: MyBuyIn | null
const useMyBuyIn = jest.fn(() => ({ data: buyIn }))
const reportBuyIn = jest.fn(async (_payment: { sessionId: number | null; paymentMethod: string }) => {})

let reported: number[]
const reportNoShow = jest.fn(async (_report: { matchId: number; note: string }) => {})

const people = [
    { player_id: 1, first_name: 'Sam', last_name: 'Keller' },
    { player_id: 2, first_name: 'Dana', last_name: 'Ruiz' },
    { player_id: 3, first_name: 'Lee', last_name: 'Park' },
]
const division = { division_id: 1, name: 'Pikes Peak' }

jest.unstable_mockModule('~/components/matches', () => ({
    PaymentDialog: ({ opponentName }: { opponentName: string }) => <p>Paying for {opponentName}</p>,
    PaymentOptions: ({ amount, onReport }: { amount: number; onReport: (method: string) => void }) => (
        <button onClick={() => onReport('venmo')}>I've Paid ${amount}</button>
    ),
}))
jest.unstable_mockModule('~/components/messages', () => ({
    MatchChatDialog: ({ matchId }: { matchId: number }) => <p>Chat for match {matchId}</p>,
}))
jest.unstable_mockModule('~/lib/react-query', () => ({
    useAllPlayers: () => ({ data: people, isLoading: false }),
    useDivisionPlayers: () => ({ data: people }),
    useGames: () => ({ data: games }),
    useMatchChats: () => ({ data: [{ match_id: 1, unread_count: 2 }] }),
    useMatches: () => ({ data: matches, isLoading: false }),
    useMatchScoreSubmission,
    useMyBuyIn,
    useMyNoShows: () => ({ data: reported }),
    usePlayerDivisions: () => ({ data: [division] }),
    usePlayerPayments: () => ({ data: payments, isLoading: false }),
    useReportBuyIn: () => ({ mutateAsync: reportBuyIn, isPending: false }),
    useReportNoShow: () => ({ mutateAsync: reportNoShow, isPending: false }),
    useScores: () => ({ data: scores }),
    useSessions: () => ({ data: [createSession({ start_date: startDate, end_date: null })] }),
}))
// Loaded with the match lists. Jest can't read its build.
jest.unstable_mockModule('react-datepicker', () => ({ default: () => null }))

// Imported after the mocks, so they get the mocked hooks
const { createMatch, createPayment, createPlayer, createSession, renderWithProviders, screen, userEvent, within } =
    await import('~/test')
const { PlayerHome } = await import('../player-home')

const NOON = 12

/** Noon on a day this many weeks from now, as the API writes it */
const inWeeks = (weeks: number) => {
    const date = new Date()

    date.setDate(date.getDate() + weeks * 7)
    date.setHours(NOON, 0, 0, 0)

    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}T12:00:00`
}

const renderHome = (isOwn = true) =>
    renderWithProviders(
        <MemoryRouter>
            <PlayerHome
                isOwn={isOwn}
                pathTo={(path, params) => (params ? `${path}?${new URLSearchParams(params)}` : path)}
                player={createPlayer({ rating: 612 })}
            />
        </MemoryRouter>,
    )

const card = (name: string) => within(screen.getByRole('region', { name }))

beforeEach(() => {
    matches = [createMatch({ match_id: 1, scheduled_date: inWeeks(0) })]
    payments = []
    games = []
    scores = []
    submission = undefined
    buyIn = null
    reported = []
    reportNoShow.mockClear()
    useMyBuyIn.mockClear()
    reportBuyIn.mockClear()
    startDate = inWeeks(-5).slice(0, 10)
    useMatchScoreSubmission.mockClear()
})

it("opens on this week's match, ready to score", () => {
    renderHome()

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Week 6')
    expect(card('vs Dana Ruiz').getByRole('link', { name: 'Start Scoring' })).toHaveAttribute(
        'href',
        '/score/1',
    )
    expect(card('vs Dana Ruiz').getAllByText('balls to win')).toHaveLength(2)
})

it("shows both ratings, the player's first", () => {
    matches = [
        createMatch({
            match_id: 1,
            player1_id: 2,
            player2_id: 1,
            player1_rating: 655,
            player2_rating: 612,
            scheduled_date: inWeeks(0),
        }),
    ]
    renderHome()

    expect(card('vs Dana Ruiz').getAllByText(/^Rating /).map((el) => el.textContent)).toEqual([
        'Rating 612',
        'Rating 655',
    ])
})

it('has no week number without a start date', () => {
    startDate = null
    renderHome()

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Home')
})

it('opens the chat, with how many messages are new', async () => {
    renderHome()
    await userEvent.click(screen.getByRole('button', { name: 'Message Dana 2 new' }))

    expect(screen.getByText('Chat for match 1')).toBeInTheDocument()
})

it('shows the score and asks for dues once it is confirmed', async () => {
    matches = [createMatch({ match_id: 1, scheduled_date: inWeeks(0), score_status: 'confirmed' })]
    submission = {
        my_submission: {
            status: 'confirmed',
            games_json: JSON.stringify([{ winner_id: 1 }, { winner_id: 2 }, { winner_id: 1 }, { winner_id: 1 }]),
        },
        opponent_submitted: true,
        opponent_submission: null,
    } as ScoreSubmissionResponse
    renderHome()

    expect(screen.getByText("You won 3–1. Your dues aren't paid yet.")).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Pay $10 Dues' }))
    expect(screen.getByText('Paying for Dana Ruiz')).toBeInTheDocument()
})

it('puts an earlier match that needs the player above this week', () => {
    matches = [
        createMatch({ match_id: 1, scheduled_date: inWeeks(0) }),
        createMatch({ match_id: 2, player2_id: 3, scheduled_date: inWeeks(-1), score_status: 'confirmed' }),
    ]
    renderHome()

    expect(screen.getAllByRole('heading', { level: 2 }).slice(0, 2).map((h) => h.textContent)).toEqual([
        'vs Lee Park',
        'vs Dana Ruiz',
    ])
})

it('moves it down to the played matches once the dues are reported', () => {
    matches = [
        createMatch({ match_id: 2, player2_id: 3, scheduled_date: inWeeks(-1), score_status: 'confirmed' }),
    ]
    payments = [createPayment({ match_id: 2, status: 'player_pending' })]
    renderHome()

    expect(screen.queryByRole('region', { name: 'vs Lee Park' })).not.toBeInTheDocument()
    expect(screen.getByText('Waiting for dues to be confirmed')).toBeInTheDocument()
})

it('shows the next match in a bye week, without a button to score it', () => {
    matches = [
        createMatch({ match_id: 1, player2_id: null, is_bye: true, scheduled_date: inWeeks(0) }),
        createMatch({ match_id: 2, player2_id: 3, scheduled_date: inWeeks(1) }),
    ]
    renderHome()

    expect(screen.getByText('You have a bye this week')).toBeInTheDocument()
    expect(card('vs Lee Park').getByText('Your next match')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Start Scoring' })).not.toBeInTheDocument()
})

it('says who won a forfeit, which has no games', () => {
    matches = [
        createMatch({ match_id: 1, scheduled_date: inWeeks(0), completed: true, winner_id: 1, loser_id: 2 }),
    ]
    renderHome()

    expect(screen.getByText('You won.')).toBeInTheDocument()
})

it('shows where they stand, with links to the standings, their matches and their rating', () => {
    scores = [
        { player_id: 2, wins: 4, losses: 0 },
        // Has left the division
        { player_id: 9, wins: 3, losses: 1 },
        { player_id: 1, wins: 2, losses: 2 },
    ]
    renderHome()
    const season = card('Your season')

    expect(season.getByRole('link', { name: /2nd.*of 3/ })).toHaveAttribute('href', '/standings')
    expect(season.getByRole('link', { name: /2–2/ })).toHaveAttribute('href', '/profile/matches?tab=played')
    expect(season.getByRole('link', { name: /612/ })).toHaveAttribute('href', '/profile/rating')
})

it("doesn't ask for scores an admin can't load", () => {
    matches = [createMatch({ match_id: 1, scheduled_date: inWeeks(0), score_status: 'pending' })]
    renderHome(false)

    expect(useMatchScoreSubmission).toHaveBeenCalledWith(0)
    expect(useMatchScoreSubmission).not.toHaveBeenCalledWith(1)
})

it('links to every match even when both lists are empty', () => {
    matches = []
    renderHome()

    expect(screen.getByText("Matches show here after you've played them.")).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'See all played matches' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'See all upcoming matches' })).toBeInTheDocument()
})

describe('reporting a no-show', () => {
    it("is still offered on the Monday after, when it's too late to score", () => {
        jest.useFakeTimers({ now: new Date(2026, 11, 21, NOON) })

        try {
            matches = [createMatch({ match_id: 1, scheduled_date: inWeeks(-1) })]
            renderHome()

            const lastWeek = card('vs Dana Ruiz')

            expect(lastWeek.getByText('No score was sent for this match.')).toBeInTheDocument()
            expect(lastWeek.getByRole('button', { name: 'Report a No-Show' })).toBeInTheDocument()
            expect(lastWeek.queryByRole('link', { name: 'Start Scoring' })).toBeNull()
        } finally {
            jest.useRealTimers()
        }
    })

    it('tells the admin what happened', async () => {
        renderHome()
        await userEvent.click(card('vs Dana Ruiz').getByRole('button', { name: 'Report a No-Show' }))
        await userEvent.type(screen.getByLabelText(/What happened/), 'No answer')
        await userEvent.click(screen.getByRole('button', { name: 'Send to Admin' }))
        expect(reportNoShow).toHaveBeenCalledWith({ matchId: 1, note: 'No answer' })
        expect(await screen.findByText('Sent to the admin')).toBeInTheDocument()
    })

    it("says when it's been sent", () => {
        reported = [1]
        renderHome()
        expect(screen.getByText(/You told the admin that Dana didn't answer/)).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Report a No-Show' })).not.toBeInTheDocument()
    })

    it.each([
        ['with a score', { score_status: 'pending' }],
        ['from next week', { scheduled_date: inWeeks(1) }],
    ] as const)('is not for a match %s', (_, fields) => {
        matches = [createMatch({ match_id: 1, scheduled_date: inWeeks(0), ...fields })]
        renderHome()
        expect(screen.queryByRole('button', { name: 'Report a No-Show' })).not.toBeInTheDocument()
    })

    it("isn't shown to an admin viewing the player's page", () => {
        renderHome(false)
        expect(screen.queryByRole('button', { name: 'Report a No-Show' })).not.toBeInTheDocument()
    })
})

describe('buying in', () => {
    beforeEach(() => {
        matches = []
        buyIn = {
            session_id: 4,
            session_name: 'Winter 2027',
            amount: 20,
            status: 'unpaid',
            payment_method: null,
            due_date: '2027-02-08',
        }
    })

    it('asks a new player to pay, and reports it', async () => {
        renderHome()

        const section = card('Pay $20 to join Winter 2027')

        expect(section.getByText('Monday, February 8')).toBeInTheDocument()
        await userEvent.click(section.getByRole('button', { name: 'Pay $20' }))
        expect(screen.getByText(/what's left goes into the prize pool/)).toBeInTheDocument()
        await userEvent.click(screen.getByRole('button', { name: "I've Paid $20" }))
        expect(reportBuyIn).toHaveBeenCalledWith({ sessionId: 4, paymentMethod: 'venmo' })
        expect(await screen.findByText(/^Payment reported/)).toBeInTheDocument()
    })

    it('can be paid before there is a session', async () => {
        buyIn = { ...buyIn!, session_id: null, session_name: null }

        const { unmount } = renderHome()
        const section = card('Pay $20 to join CSOPL')

        expect(section.getByText(/the first session you play in/)).toBeInTheDocument()
        await userEvent.click(section.getByRole('button', { name: 'Pay $20' }))
        await userEvent.click(screen.getByRole('button', { name: "I've Paid $20" }))
        expect(reportBuyIn).toHaveBeenCalledWith({ sessionId: null, paymentMethod: 'venmo' })
        unmount()
        buyIn = { ...buyIn, status: 'confirmed' }
        renderHome()
        expect(screen.getByText(/you're in for the first session you play in/)).toBeInTheDocument()
    })

    it("doesn't mention the due date once it's past", () => {
        buyIn = { ...buyIn!, due_date: null }
        renderHome()
        expect(card('Pay $20 to join Winter 2027').queryByText(/due by/)).not.toBeInTheDocument()
    })

    it("says when it's waiting for the admin, and when it's paid", () => {
        buyIn = { ...buyIn!, status: 'player_pending', payment_method: 'cashapp' }

        const { unmount } = renderHome()

        expect(screen.getByText(/You sent your \$20 buy-in by Cash App/)).toBeInTheDocument()
        unmount()
        buyIn = { ...buyIn, status: 'confirmed' }
        renderHome()
        expect(screen.getByText(/you're in for Winter 2027/)).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: /Pay/ })).not.toBeInTheDocument()
    })

    it("isn't shown to an admin viewing the player's page", () => {
        renderHome(false)
        expect(useMyBuyIn).not.toHaveBeenCalled()
    })
})
