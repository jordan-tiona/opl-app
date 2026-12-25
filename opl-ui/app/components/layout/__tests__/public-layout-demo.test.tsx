import { jest } from '@jest/globals'
import { MemoryRouter, Route, Routes } from 'react-router'

import type { User } from '~/lib'

let user: User | null
const demoLogin = jest.fn<(input: unknown) => Promise<unknown>>()

jest.unstable_mockModule('~/lib/auth', () => ({
    useAuth: () => ({ user, demoLogin }),
}))
jest.unstable_mockModule('~/lib/env', () => ({ env: {}, DEMO_MODE: true }))
jest.unstable_mockModule('@react-oauth/google', () => ({
    useGoogleOAuth: () => ({ clientId: '', scriptLoadedSuccessfully: true }),
}))

// Imported after the mocks, so they see the demo
const { PublicLayout } = await import('../public-layout')
const { createMockUser, renderWithProviders, screen, userEvent } = await import('~/test')

describe('PublicLayout in the demo', () => {
    it.each([
        ['Try Admin', 'admin', 'Dashboard page'],
        ['Try Player', 'player', 'Profile page'],
    ])('has %s in place of signing in', async (name, role, page) => {
        user = null
        demoLogin.mockResolvedValue({
            success: true,
            user: createMockUser({ is_admin: role === 'admin' }),
        })
        renderWithProviders(
            <MemoryRouter initialEntries={['/']}>
                <Routes>
                    <Route element={<PublicLayout />} path="/" />
                    <Route element="Dashboard page" path="/dashboard" />
                    <Route element="Profile page" path="/profile" />
                </Routes>
            </MemoryRouter>,
        )

        expect(screen.queryByText('Player Sign In')).not.toBeInTheDocument()
        await userEvent.click(screen.getByRole('button', { name }))

        expect(demoLogin).toHaveBeenCalledWith(role)
        expect(await screen.findByText(page)).toBeInTheDocument()
    })
})
