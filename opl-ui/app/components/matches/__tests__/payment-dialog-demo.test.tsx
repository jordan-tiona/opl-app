import { jest } from '@jest/globals'
import { fireEvent } from '@testing-library/react'

jest.unstable_mockModule('~/lib/env', () => ({ env: {}, DEMO_MODE: true }))
// Loaded with ~/components/matches for the schedule dialog. Jest can't read its build.
jest.unstable_mockModule('react-datepicker', () => ({ default: () => null }))
jest.unstable_mockModule('~/lib/api', () => ({
    api: {
        payments: {
            // The demo API has no payment accounts
            methods: async () => ({ cashapp: null, venmo: null, zelle: null }),
            listForMatch: async () => [],
        },
    },
}))

// Imported after the mocks, so they see the demo
const { PaymentDialog } = await import('~/components/matches')
const { createMatch, createPlayer, renderWithProviders, screen } = await import('~/test')

const renderDialog = () =>
    renderWithProviders(
        <PaymentDialog
            open
            currentPlayer={createPlayer()}
            dues={10}
            match={createMatch({ score_status: 'confirmed' })}
            onClose={jest.fn()}
        />,
    )

describe('PaymentDialog in the demo', () => {
    it('shows every payment method, with links turned off', async () => {
        renderDialog()
        expect(await screen.findByRole('tab', { name: 'Cash App' })).toBeInTheDocument()

        for (const name of ['Venmo', 'Zelle']) {
            expect(screen.getByRole('tab', { name })).toBeInTheDocument()
        }

        expect(screen.getByText('Payment links are turned off in the demo')).toBeInTheDocument()
        expect(screen.getByRole('link', { name: 'Open Cash App' })).toHaveAttribute(
            'aria-disabled',
            'true',
        )
        expect(screen.getByRole('button', { name: "I've Paid via Cash App" })).toBeDisabled()
    })

    it("doesn't show the league's Zelle", async () => {
        renderDialog()
        fireEvent.click(await screen.findByRole('tab', { name: 'Zelle' }))

        expect(screen.getByText("the league's Zelle")).toBeInTheDocument()
        expect(screen.getByRole('button', { name: "I've Paid via Zelle" })).toBeDisabled()
    })
})
