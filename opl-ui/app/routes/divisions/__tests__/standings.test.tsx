import { jest } from '@jest/globals'
import { MemoryRouter } from 'react-router'

import type { Session } from '~/lib'

let sessions: Session[] = []

jest.unstable_mockModule('~/lib/env', () => ({ env: {}, DEMO_MODE: false }))
const admin = { user_id: 1, email: 'admin@csopl.com', is_admin: true, player_id: null }

jest.unstable_mockModule('~/lib/auth', () => ({
    useAuth: () => ({ user: admin, loading: false }),
    AuthProvider: ({ children }: { children: React.ReactNode }) => children,
}))
jest.unstable_mockModule('react-datepicker', () => ({ default: () => null }))
jest.unstable_mockModule('~/lib/api', () => ({
    api: {
        players: { list: async () => [], divisions: async () => [] },
        divisions: { list: async () => [], players: async () => [] },
        matches: { scores: async () => [] },
        sessions: {
            list: async (params?: { active?: boolean }) =>
                sessions.filter((s) => params?.active === undefined || s.active === params.active),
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
