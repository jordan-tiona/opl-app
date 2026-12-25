import { jest } from '@jest/globals'
import { MemoryRouter, Route, Routes } from 'react-router'

import type { Session } from '~/lib'

let sessions: Session[]

jest.unstable_mockModule('~/lib/env', () => ({ env: {}, DEMO_MODE: false }))
jest.unstable_mockModule('react-datepicker', () => ({ default: () => null }))
jest.unstable_mockModule('~/lib/auth', () => ({
    useAuth: () => ({ user: { user_id: 1, is_admin: true, player_id: null }, loading: false }),
    AuthProvider: ({ children }: { children: React.ReactNode }) => children,
}))
jest.unstable_mockModule('~/lib/api', () => ({
    api: {
        divisions: {
            get: async () => ({ division_id: 1, name: 'Pikes Peak', day_of_week: null }),
            list: async () => [],
            players: async () => [],
            getPlayers: async () => [],
        },
        players: { list: async () => [] },
        sessions: { list: async () => sessions },
    },
}))

// Imported after the mocks, so they get the mocked API
const { DivisionDetailPage } = await import('../detail')
const { createSession, renderWithProviders, screen } = await import('~/test')

const renderPage = () =>
    renderWithProviders(
        <MemoryRouter initialEntries={['/divisions/1']}>
            <Routes>
                <Route element={<DivisionDetailPage />} path="/divisions/:id" />
            </Routes>
        </MemoryRouter>,
    )

it('names the session it is playing in', async () => {
    sessions = [createSession({ name: 'Fall', active: true })]
    renderPage()
    expect(await screen.findByText('Playing in Fall')).toBeInTheDocument()
})

it("doesn't say it's still playing in a session that has ended", async () => {
    sessions = [createSession({ name: 'Fall', active: false })]
    renderPage()
    expect(await screen.findByText('Last played in Fall')).toBeInTheDocument()
    expect(screen.queryByText('Playing in Fall')).not.toBeInTheDocument()
})
