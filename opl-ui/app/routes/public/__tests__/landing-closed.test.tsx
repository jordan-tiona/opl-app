import { jest } from '@jest/globals'
import { MemoryRouter } from 'react-router'

jest.unstable_mockModule('~/lib/auth', () => ({ useAuth: () => ({ user: null }) }))
jest.unstable_mockModule('~/lib/join', () => ({ JOIN_OPEN: false }))
jest.unstable_mockModule('@react-oauth/google', () => ({
    useGoogleOAuth: () => ({ clientId: '', scriptLoadedSuccessfully: false }),
}))

// Imported after the mocks, so they see sign-ups closed
const { PublicLayout } = await import('~/components/layout/public-layout')
const { LandingPage } = await import('../landing')
const { renderWithProviders, screen } = await import('~/test')

beforeEach(() => {
    window.IntersectionObserver = class {
        observe() {}
        disconnect() {}
    } as never
    // The break on the landing page's table, which jsdom can't animate
    Element.prototype.animate = () => ({ cancel: () => {} }) as Animation
})

it('says sign-ups are closed, with nothing that offers to join', () => {
    renderWithProviders(
        <MemoryRouter>
            <LandingPage />
            <PublicLayout />
        </MemoryRouter>,
    )

    expect(screen.getByText('Sign-ups are closed right now')).toBeInTheDocument()
    expect(
        screen.getByText('Registration is currently closed. Please check back later.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /join/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /join/i })).not.toBeInTheDocument()
})
