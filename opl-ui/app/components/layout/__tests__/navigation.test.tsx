import { jest } from '@jest/globals'
import { MemoryRouter } from 'react-router'

import type { MatchChatSummary, Message, User } from '~/lib'

let user: User
let messages: Pick<Message, 'is_read'>[]
let chats: Pick<MatchChatSummary, 'unread_count'>[]
const logout = jest.fn()

jest.unstable_mockModule('~/lib/auth', () => ({
    useAuth: () => ({ user, loading: false, logout }),
}))
jest.unstable_mockModule('~/lib/react-query', () => ({
    useMessages: () => ({ data: messages }),
    useMatchChats: () => ({ data: chats }),
}))

// Imported after the mocks, so they get the mocked hooks
const { BottomTabs, MoreSheet, playerNavigation, Sidebar } = await import('~/components/layout')
const { createMockUser, renderWithProviders, screen, userEvent } = await import('~/test')

const renderAt = (path: string, ui: React.ReactElement) =>
    renderWithProviders(<MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>)

const linkNames = () => screen.getAllByRole('link').map((link) => link.textContent)

beforeEach(() => {
    logout.mockReset()
    user = createMockUser()
    messages = []
    chats = []
})

describe('Sidebar', () => {
    it("shows a player's pages", () => {
        renderAt('/profile', <Sidebar />)

        expect(linkNames()).toEqual([
            'Home',
            'Standings',
            'Messages',
            'Help',
            'Contact Us',
            'League Site',
            'Test User',
        ])
        expect(screen.getByRole('link', { name: 'Your account, Test User' })).toHaveAttribute(
            'href',
            '/account',
        )
        expect(screen.getByAltText('CSOPL')).toBeInTheDocument()
    })

    it("shows an admin's pages", () => {
        user = createMockUser({ is_admin: true })
        renderAt('/dashboard', <Sidebar />)

        expect(linkNames()).toEqual([
            'Dashboard',
            'Players',
            'Divisions',
            'Sessions',
            'Matches',
            'Standings',
            'Messages',
            'League Site',
        ])
    })

    it('marks only the current page, on its detail pages too', () => {
        user = createMockUser({ is_admin: true })
        renderAt('/players/12', <Sidebar />)

        expect(screen.getByRole('link', { current: 'page' })).toHaveTextContent('Players')
    })

    it('counts unread announcements and chat messages together', () => {
        messages = [{ is_read: false }, { is_read: true }]
        chats = [{ unread_count: 2 }, { unread_count: 0 }]
        renderAt('/profile', <Sidebar />)

        expect(screen.getByRole('link', { name: 'Messages, 3 unread' })).toHaveTextContent('3')
    })

    it('shows who is signed in, and signs them out', async () => {
        user = createMockUser({ name: 'John Doe' })
        renderAt('/profile', <Sidebar />)

        expect(screen.getByText('John Doe')).toBeInTheDocument()
        await userEvent.click(screen.getByRole('button', { name: 'Sign Out' }))
        expect(logout).toHaveBeenCalled()
    })
})

describe('BottomTabs', () => {
    it('gives a player three tabs, with no More', () => {
        renderAt('/score/5', <BottomTabs onMore={jest.fn()} />)

        expect(linkNames()).toEqual(['Home', 'Standings', 'Messages'])
        expect(screen.queryByRole('button', { name: 'More' })).not.toBeInTheDocument()
        expect(screen.getByRole('link', { current: 'page' })).toHaveTextContent('Home')
    })

    it('gives an admin a More tab, marked on the pages it leads to', async () => {
        const onMore = jest.fn()

        user = createMockUser({ is_admin: true })
        renderAt('/sessions/3', <BottomTabs onMore={onMore} />)

        expect(linkNames()).toEqual(['Dashboard', 'Matches', 'Players', 'Messages'])
        const more = screen.getByRole('button', { name: 'More', current: true })

        await userEvent.click(more)
        expect(onMore).toHaveBeenCalled()
    })
})

describe('MoreSheet', () => {
    // Between them, a phone has to reach everything a desktop does. Players have the rest on their
    // account page instead.
    it('has every page the tabs leave out', () => {
        user = createMockUser({ is_admin: true })
        const sidebar = renderAt('/dashboard', <Sidebar />)
        const everything = linkNames()

        sidebar.unmount()
        const tabs = renderAt('/dashboard', <BottomTabs onMore={jest.fn()} />)
        const inTabs = linkNames()

        tabs.unmount()
        renderAt('/dashboard', <MoreSheet open onClose={jest.fn()} />)

        expect([...inTabs, ...linkNames()].sort()).toEqual([...everything].sort())
        expect(screen.getByRole('button', { name: 'Sign Out' })).toBeInTheDocument()
    })
})

it('leaves no player page out of both the tabs and their account page', () => {
    const { sidebar, tabs, more } = playerNavigation

    expect([...tabs, ...more].map((i) => i.path).sort()).toEqual(sidebar.map((i) => i.path).sort())
})
