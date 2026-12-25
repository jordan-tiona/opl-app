import { jest } from '@jest/globals'
import { MemoryRouter } from 'react-router'

import type { Session } from '~/lib'

let sessions: Session[] = []
let isAdmin = true
/** The request that fails */
let failing: 'active sessions' | 'own divisions' | null = null

jest.unstable_mockModule('~/lib/env', () => ({ env: {}, DEMO_MODE: false }))
const user = () => ({ user_id: 1, email: 'admin@csopl.com', is_admin: isAdmin, player_id: 4 })

jest.unstable_mockModule('~/lib/auth', () => ({
    useAuth: () => ({ user: user(), loading: false }),
    AuthProvider: ({ children }: { children: React.ReactNode }) => children,
}))
jest.unstable_mockModule('react-datepicker', () => ({ default: () => null }))
jest.unstable_mockModule('~/lib/api', () => ({
    api: {
        players: {
            list: async () => [],
            getDivisions: async () => {
                if (failing === 'own divisions') {
                    throw new Error('Server error')
                }

                return []
            },
        },
        divisions: { list: async () => [], players: async () => [] },
        matches: { scores: async () => [] },
        sessions: {
            list: async (params?: { active?: boolean }) => {
                if (params?.active && failing === 'active sessions') {
                    throw new Error('Server error')
                }

                return sessions.filter(
                    (s) => params?.active === undefined || s.active === params.active,
                )
            },
            forfeits: async () => [],
            standings: async (id: number) => [
                {
                    division_id: 1,
                    division_name: `Division of ${id}`,
                    standings: [
                        {
                            player_id: 4,
                            first_name: 'Ada',
                            last_name: 'Gone',
                            score: 6,
                            wins: 2,
                            losses: 1,
                            byes: 1,
                            bye_points: 2,
                        },
                    ],
                },
            ],
        },
    },
}))

const { StandingsPage } = await import('../standings')
const { createSession, renderWithProviders, screen, userEvent } = await import('~/test')

const spring = createSession({
    session_id: 1,
    name: 'Spring',
    active: false,
    start_date: '2026-03-09',
})
const fall = createSession({ session_id: 2, name: 'Fall', active: false, start_date: '2026-09-07' })
const now = createSession({ session_id: 3, name: 'Winter', active: true, start_date: '2026-11-02' })

const renderPage = (url = '/standings') =>
    renderWithProviders(
        <MemoryRouter initialEntries={[url]}>
            <StandingsPage />
        </MemoryRouter>,
    )

describe('StandingsPage with past sessions', () => {
    it('opens on the last finished session when none is being played', async () => {
        sessions = [spring, fall]
        renderPage()
        expect(await screen.findByText('Division of 2')).toBeInTheDocument()
        expect(screen.getByText('Ada Gone')).toBeInTheDocument()
        expect(screen.getByRole('cell', { name: '2–1, 1 bye' })).toBeInTheDocument()
        // Today's rating says nothing about how a past session went
        expect(screen.queryByText('Rating')).not.toBeInTheDocument()
    })

    it('opens on the current session, and switches to a past one', async () => {
        sessions = [spring, now, fall]
        renderPage()
        const picker = await screen.findByRole('combobox', { name: 'Session' })

        expect(picker).toHaveTextContent('Current')
        await userEvent.click(picker)
        expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
            'Current',
            'Fall',
            'Spring',
        ])
        await userEvent.click(screen.getByRole('option', { name: 'Spring' }))
        expect(await screen.findByText('Division of 1')).toBeInTheDocument()
    })

    it('opens a linked session, and has no picker without past sessions', async () => {
        sessions = [spring, now]
        const { unmount } = renderPage('/standings?session=1')

        expect(await screen.findByText('Division of 1')).toBeInTheDocument()
        unmount()

        sessions = [now]
        renderPage()
        expect(await screen.findByText('No session is being played right now.')).toBeInTheDocument()
        expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    })
})

describe('StandingsPage when a request fails', () => {
    beforeEach(() => {
        sessions = [now]
    })
    afterEach(() => {
        isAdmin = true
        failing = null
    })

    it('says so if the sessions being played could not be loaded', async () => {
        failing = 'active sessions'
        renderPage()
        expect(await screen.findByText(/Failed to load standings: Server error/)).toBeVisible()
    })

    it("says so if the player's own divisions could not be loaded", async () => {
        isAdmin = false
        failing = 'own divisions'
        renderPage()
        expect(await screen.findByText(/Failed to load standings: Server error/)).toBeVisible()
        expect(screen.queryByText('No session is being played right now.')).not.toBeInTheDocument()
    })

    it("doesn't matter to an admin, who sees every division", async () => {
        failing = 'own divisions'
        renderPage()
        expect(await screen.findByText('No session is being played right now.')).toBeVisible()
    })
})
