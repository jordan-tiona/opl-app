import { jest } from '@jest/globals'
import { MemoryRouter } from 'react-router'

import type { Player, User } from '~/lib'

let user: User
const logout = jest.fn()
const update = jest.fn<(change: { id: number; data: Partial<Player> }) => Promise<void>>()

jest.unstable_mockModule('~/lib/auth', () => ({ useAuth: () => ({ user, logout }) }))
jest.unstable_mockModule('~/lib/react-query', () => ({
    useAllPlayers: () => ({}),
    useMatchChats: () => ({}),
    useMessages: () => ({}),
    usePlayer: (id: number) => ({ data: id ? createPlayer({ phone: '719-555-0100' }) : undefined }),
    useUpdatePlayer: () => ({ mutateAsync: update, isPending: false }),
}))
jest.unstable_mockModule('~/components/profile', async () => ({
    AccountForm: (await import('~/components/profile/account-form')).AccountForm,
    PlayerPage: (await import('~/components/profile/player-page')).PlayerPage,
}))

// Imported after the mocks, so they get the mocked hooks
const { createMockUser, createPlayer, renderWithProviders, screen, userEvent } =
    await import('~/test')
const { AccountPage } = await import('../account')

const renderPage = () =>
    renderWithProviders(
        <MemoryRouter>
            <AccountPage />
        </MemoryRouter>,
    )

beforeEach(() => {
    user = createMockUser()
    logout.mockReset()
    update.mockReset()
    update.mockResolvedValue()
})

it('saves only what changed', async () => {
    renderPage()
    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeDisabled()

    await userEvent.clear(screen.getByLabelText('Phone'))
    await userEvent.type(screen.getByLabelText('Phone'), '719-555-0123')
    await userEvent.click(screen.getByRole('switch', { name: 'Match reminders' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save Changes' }))

    expect(update).toHaveBeenCalledWith({
        id: 1,
        data: { phone: '719-555-0123', match_reminders: false },
    })
    expect(await screen.findByText('Changes saved')).toBeInTheDocument()
})

it('lets someone without a player sign out', async () => {
    user = createMockUser({ player_id: null })
    renderPage()

    expect(screen.getByText('No player profile linked to your account.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Sign Out' }))
    expect(logout).toHaveBeenCalled()
})
