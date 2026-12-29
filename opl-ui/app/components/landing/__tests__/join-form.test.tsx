import { jest } from '@jest/globals'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'

const submit = jest.fn<(input: unknown) => Promise<unknown>>()
const executeRecaptcha = jest.fn<(action: string) => Promise<string>>()
let recaptchaReady: boolean

jest.unstable_mockModule('~/lib/api', () => ({ api: { join: { submit } } }))
jest.unstable_mockModule('react-google-recaptcha-v3', () => ({
    GoogleReCaptchaProvider: ({ children }: { children: ReactNode }) => children,
    useGoogleReCaptcha: () => ({ executeRecaptcha: recaptchaReady ? executeRecaptcha : undefined }),
}))

// Imported after the mocks, so they get the mocked modules
const { JoinForm } = await import('~/components/landing')
const { act, renderWithProviders, screen, userEvent } = await import('~/test')

let scrollNear: () => void

const renderForm = () => {
    renderWithProviders(
        <MemoryRouter>
            <JoinForm />
        </MemoryRouter>,
    )
}

const fillIn = async (email = ' sam@example.com ') => {
    await userEvent.type(screen.getByLabelText('Name'), 'Sam Keller')
    await userEvent.type(screen.getByLabelText('Google account email'), email)
    await userEvent.type(screen.getByLabelText('Phone number'), '719-555-0199')
}

const send = () => userEvent.click(screen.getByRole('button', { name: 'Join the League' }))

beforeEach(() => {
    recaptchaReady = true
    submit.mockReset().mockResolvedValue({})
    executeRecaptcha.mockReset().mockResolvedValue('token')
    window.IntersectionObserver = class {
        constructor(callback: IntersectionObserverCallback) {
            scrollNear = () =>
                callback([{ isIntersecting: true } as IntersectionObserverEntry], this as never)
        }
        observe() {}
        disconnect() {}
    } as never
})

describe('JoinForm', () => {
    it('sends the details once Google has checked them', async () => {
        renderForm()
        act(() => scrollNear())
        await fillIn()
        await send()

        expect(executeRecaptcha).toHaveBeenCalledWith('join')
        expect(submit).toHaveBeenCalledWith({
            name: 'Sam Keller',
            email: 'sam@example.com',
            phone: '(719) 555-0199',
            recaptchaToken: 'token',
        })
        expect(screen.getByRole('status')).toHaveTextContent('Thanks for signing up!')
        expect(screen.getByRole('status')).toHaveFocus()
    })

    it('says what is missing beside each field, and goes to the first', async () => {
        renderForm()
        act(() => scrollNear())
        await userEvent.type(screen.getByLabelText('Name'), 'Sam Keller')
        await userEvent.type(screen.getByLabelText('Google account email'), 'sam@example')
        await send()

        const email = screen.getByLabelText('Google account email')

        expect(email).toHaveFocus()
        expect(email).toBeInvalid()
        expect(email).toHaveAccessibleDescription(/Enter a valid email/)
        expect(screen.getByLabelText('Phone number')).toBeInvalid()
        expect(screen.getByLabelText('Name')).toBeValid()
        expect(submit).not.toHaveBeenCalled()

        await userEvent.type(email, '.com')
        expect(email).toBeValid()
    })

    it('links to help for an email without a Google account, in a new tab', () => {
        renderForm()
        const link = screen.getByRole('link', { name: "You'll need a Google account for it" })

        expect(link).toHaveAttribute('href', '/help#signing-in')
        expect(link).toHaveAttribute('target', '_blank')
    })

    it("keeps what was typed when Google's check hasn't loaded or the league refuses it", async () => {
        recaptchaReady = false
        renderForm()
        act(() => scrollNear())
        await fillIn()
        await send()
        expect(screen.getByText('reCAPTCHA not ready, please try again')).toBeInTheDocument()
        expect(submit).not.toHaveBeenCalled()

        recaptchaReady = true
        submit.mockRejectedValue(new Error('reCAPTCHA verification failed'))
        await userEvent.type(screen.getByLabelText('Name'), '!')
        await send()
        expect(await screen.findByText('reCAPTCHA verification failed')).toBeInTheDocument()
        expect(screen.getByLabelText('Name')).toHaveValue('Sam Keller!')
    })
})
