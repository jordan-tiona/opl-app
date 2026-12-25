import { jest } from '@jest/globals'
import { fireEvent } from '@testing-library/react'

import type { Payment, Player } from '~/lib'

const update = jest.fn<(id: number, data: Partial<Player>) => Promise<Partial<Player>>>()
const report = jest.fn<(matchId: number, method: string) => Promise<Partial<Payment>>>()
let myPayments: Partial<Payment>[] = []

jest.unstable_mockModule('~/lib/api', () => ({
    api: {
        players: { update },
        payments: {
            methods: async () => ({ cashapp: 'LeagueCash', venmo: 'League-Venmo', zelle: null }),
            listForMatch: async () => myPayments,
            report,
        },
    },
}))
// Loaded with ~/components/matches for the schedule dialog. Jest can't read its build.
jest.unstable_mockModule('react-datepicker', () => ({ default: () => null }))

// Imported after the mocks
const { PaymentDialog } = await import('~/components/matches')
const { createMatch, createPayment, createPlayer, renderWithProviders, screen, waitFor } =
    await import('~/test')

const renderDialog = (player: Partial<Player> = { cashapp_name: '$sam', venmo_name: '@sam' }) =>
    renderWithProviders(
        <PaymentDialog
            open
            currentPlayer={createPlayer({ player_id: 1, ...player })}
            dues={10}
            match={createMatch({ match_id: 7, score_status: 'confirmed' })}
            opponentName="Dana Ruiz"
            onClose={jest.fn()}
        />,
    )

describe('PaymentDialog', () => {
    beforeEach(() => {
        myPayments = []
        update.mockReset()
        update.mockResolvedValue({ player_id: 1 })
        report.mockReset()
        report.mockResolvedValue({ match_id: 7 })
    })

    it('links to the payment apps with the dues filled in', async () => {
        renderDialog()

        expect(await screen.findByRole('link', { name: 'Open Cash App' })).toHaveAttribute(
            'href',
            'https://cash.app/$LeagueCash/10',
        )
        fireEvent.click(screen.getByRole('tab', { name: 'Venmo' }))
        expect(screen.getByRole('link', { name: 'Open Venmo' }).getAttribute('href')).toContain(
            'venmo.com/League-Venmo?txn=pay&amount=10',
        )
    })

    it('only offers the methods the league takes', async () => {
        renderDialog()
        await screen.findByRole('tab', { name: 'Cash App' })

        expect(screen.queryByRole('tab', { name: 'Zelle' })).not.toBeInTheDocument()
    })

    it('tells the admin which method was used', async () => {
        renderDialog()
        fireEvent.click(await screen.findByRole('tab', { name: 'Venmo' }))
        fireEvent.click(screen.getByRole('button', { name: "I've Paid via Venmo" }))

        await waitFor(() => expect(report).toHaveBeenCalledWith(7, 'venmo'))
        expect(await screen.findByText(/^Payment reported/)).toBeInTheDocument()
    })

    it('asks for a missing payment name first, and saves it', async () => {
        renderDialog({ cashapp_name: '$sam' })
        fireEvent.click(await screen.findByRole('tab', { name: 'Venmo' }))
        fireEvent.click(screen.getByRole('button', { name: "I've Paid via Venmo" }))

        const name = await screen.findByLabelText('Venmo Name')

        expect(screen.getByRole('button', { name: 'Save and Send' })).toBeDisabled()
        fireEvent.change(name, { target: { value: ' @sam-keller ' } })
        fireEvent.click(screen.getByRole('button', { name: 'Save and Send' }))

        await waitFor(() => expect(report).toHaveBeenCalledWith(7, 'venmo'))
        expect(update).toHaveBeenCalledWith(1, { venmo_name: '@sam-keller' })
    })

    it("doesn't send the payment if the name isn't saved", async () => {
        update.mockRejectedValue(new Error('No connection'))
        renderDialog({})
        fireEvent.click(await screen.findByRole('button', { name: "I've Paid via Cash App" }))
        fireEvent.change(await screen.findByLabelText('Cash App Name'), {
            target: { value: '$sam' },
        })
        fireEvent.click(screen.getByRole('button', { name: 'Save and Send' }))

        expect(await screen.findByText('No connection')).toBeInTheDocument()
        expect(screen.getByLabelText('Cash App Name')).toHaveValue('$sam')
        expect(report).not.toHaveBeenCalled()
    })

    it('shows a receipt once the admin confirms', async () => {
        myPayments = [
            createPayment({
                match_id: 7,
                player_id: 1,
                status: 'confirmed',
                payment_method: 'cashapp',
                player_confirmed_at: '2026-12-16T03:00:00',
                admin_confirmed_at: '2026-12-17T03:00:00',
            }),
        ]
        renderDialog()

        expect(await screen.findByText('Dues Receipt')).toBeInTheDocument()
        expect(screen.getByText('Cash App')).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: /I've Paid/ })).not.toBeInTheDocument()
    })
})
