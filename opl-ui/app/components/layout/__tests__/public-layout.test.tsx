import { jest } from '@jest/globals'
import { MemoryRouter, Route, Routes } from 'react-router'

import type { User } from '~/lib'

let user: User | null
const login = jest.fn<(input: unknown) => Promise<unknown>>()

jest.unstable_mockModule('~/lib/auth', () => ({
    useAuth: () => ({ user, login }),
}))
jest.unstable_mockModule('@react-oauth/google', () => ({
    useGoogleOAuth: () => ({ clientId: 'client', scriptLoadedSuccessfully: true }),
}))

// Imported after the mocks, so they get the mocked hooks
const { PublicLayout } = await import('../public-layout')
const { act, createMockUser, renderWithProviders, screen, within } = await import('~/test')

const google = {
    initialize: jest.fn<(options: { callback: (r: { credential: string }) => Promise<void> }) => void>(),
    renderButton: jest.fn<(parent: HTMLElement) => void>(),
}

const renderLayout = () =>
    renderWithProviders(
        <MemoryRouter initialEntries={['/']}>
            <Routes>
                <Route element={<PublicLayout />}>
                    <Route element="Landing" path="/" />
                </Route>
                <Route element="Dashboard page" path="/dashboard" />
                <Route element="Profile page" path="/profile" />
            </Routes>
        </MemoryRouter>,
    )

beforeEach(() => {
    user = null
    login.mockReset()
    google.initialize.mockReset()
    google.renderButton.mockReset()
    Object.assign(window, { google: { accounts: { id: google } } })
})

describe('PublicLayout', () => {
    it("puts Google's button over the sign in text in the header and the footer", () => {
        renderLayout()

        const parents = google.renderButton.mock.calls.map(([parent]) => parent)

        expect(google.initialize).toHaveBeenCalledTimes(1)
        expect(parents).toHaveLength(2)
        expect(screen.getByRole('banner')).toContainElement(parents[0])
        expect(screen.getByRole('contentinfo')).toContainElement(parents[1])
    })

    it.each([
        [true, 'Dashboard page'],
        [false, 'Profile page'],
    ])('opens the app after signing in with Google (admin: %s)', async (is_admin, page) => {
        login.mockResolvedValue({ success: true, user: createMockUser({ is_admin }) })
        renderLayout()

        await act(() => google.initialize.mock.calls[0][0].callback({ credential: 'token' }))

        expect(login).toHaveBeenCalledWith({ credential: 'token' })
        expect(screen.getByText(page)).toBeInTheDocument()
    })

    it("stays and says why when the account isn't in the league", async () => {
        login.mockResolvedValue({ success: false, error: 'No player with that email' })
        renderLayout()

        await act(() => google.initialize.mock.calls[0][0].callback({ credential: 'token' }))

        expect(screen.getByText('Landing')).toBeInTheDocument()
        expect(screen.getByText('No player with that email')).toBeInTheDocument()
    })

    it.each([
        [true, 'Open Dashboard', '/dashboard'],
        [false, 'Go to App', '/profile'],
    ])('links to the app instead when signed in (admin: %s)', (is_admin, name, path) => {
        user = createMockUser({ is_admin })
        renderLayout()

        const header = within(screen.getByRole('banner'))

        expect(header.getByRole('link', { name })).toHaveAttribute('href', path)
        expect(screen.queryByText('Player Sign In')).not.toBeInTheDocument()
        expect(google.renderButton).not.toHaveBeenCalled()
    })
})
