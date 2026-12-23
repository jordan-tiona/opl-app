import { jest } from '@jest/globals'

jest.unstable_mockModule('~/lib/env', () => ({ env: {}, DEMO_MODE: false }))

const { MessageText } = await import('../message-text')
const { renderWithProviders, screen, userEvent, waitFor } = await import('~/test')

describe('MessageText', () => {
    it('warns before opening another site', async () => {
        renderWithProviders(<MessageText text="Play here? https://www.csopl.com@evil.example/a" />)
        // Not a link yet, so it can't be opened without the warning
        expect(screen.queryByRole('link')).not.toBeInTheDocument()

        const address = screen.getByRole('button', { name: /evil.example/ })

        await userEvent.click(address)
        expect(screen.getByRole('dialog')).toHaveTextContent('This link goes to evil.example')
        expect(screen.getByRole('link', { name: 'Open site' })).toHaveAttribute(
            'href',
            'https://www.csopl.com@evil.example/a',
        )

        await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    })

    it("doesn't warn about our own site", () => {
        const url = `${window.location.origin}/standings`

        renderWithProviders(<MessageText text={`See ${url}`} />)
        expect(screen.getByRole('link', { name: url })).toHaveAttribute('href', url)
    })
})
