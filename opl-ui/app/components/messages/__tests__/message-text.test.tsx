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
        expect(screen.getByRole('link', { name: 'Open Site' })).toHaveAttribute(
            'href',
            'https://www.csopl.com@evil.example/a',
        )

        await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    })

    it("doesn't warn about our own site", () => {
        const url = `${window.location.origin}/standings`

        renderWithProviders(<MessageText text={`See ${url} or csopl.com/help or www.csopl.com`} />)
        expect(screen.getByRole('link', { name: url })).toHaveAttribute('href', url)
        expect(screen.getByRole('link', { name: 'csopl.com/help' })).toHaveAttribute(
            'href',
            'https://csopl.com/help',
        )
        expect(screen.getByRole('link', { name: 'www.csopl.com' })).toBeInTheDocument()
    })

    it('warns about addresses that only look like ours', () => {
        renderWithProviders(<MessageText text="csopl.com.evil.example/a evil-csopl.com" />)
        expect(screen.queryByRole('link')).not.toBeInTheDocument()
        expect(screen.getAllByRole('button')).toHaveLength(2)
    })
})
