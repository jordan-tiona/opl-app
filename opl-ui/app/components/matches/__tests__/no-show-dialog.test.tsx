import { jest } from '@jest/globals'

import type { NoShowDecision } from '~/lib'

const settle = jest.fn(async (_id: number, _decision: NoShowDecision) => ({}))

jest.unstable_mockModule('~/lib/env', () => ({ env: {}, DEMO_MODE: false }))
// Loaded with ~/components/matches for the schedule dialog. Jest can't read its build.
jest.unstable_mockModule('react-datepicker', () => ({ default: () => null }))
jest.unstable_mockModule('~/lib/api', () => ({ api: { noShows: { settle } } }))

const { NoShowDialog } = await import('~/components/matches')
const { createMatch, createPlayer, renderWithProviders, screen, userEvent, waitFor } =
    await import('~/test')

const onClose = jest.fn()

const renderDialog = (isReported = true, match = {}) =>
    renderWithProviders(
        <NoShowDialog
            isReported={isReported}
            match={createMatch({ match_id: 7, ...match })}
            player1={createPlayer({ player_id: 1, first_name: 'Alice', last_name: 'Ames' })}
            player2={createPlayer({ player_id: 2, first_name: 'Bob', last_name: 'Burns' })}
            onClose={onClose}
        />,
    )

beforeEach(() => {
    settle.mockClear()
    onClose.mockClear()
})

it('says what happens before giving a strike', async () => {
    renderDialog()
    expect(screen.getByRole('button', { name: 'Save Decision' })).toBeDisabled()
    await userEvent.click(screen.getByRole('radio', { name: "Bob didn't answer or show up" }))
    expect(screen.getByText(/Bob gets a strike, and Alice gets a bye/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Save Decision' }))
    expect(settle).toHaveBeenCalledWith(7, { outcome: 'no_show', absent_player_id: 2 })
    await waitFor(() => expect(onClose).toHaveBeenCalled())
})

it('gives nobody a strike when neither tried', async () => {
    renderDialog()
    await userEvent.click(screen.getByRole('radio', { name: 'Neither of them tried' }))
    expect(screen.getByText(/nobody gets a strike/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Save Decision' }))
    expect(settle).toHaveBeenCalledWith(7, { outcome: 'not_played' })
})

it('mentions a score that one of them sent', () => {
    const { unmount } = renderDialog()

    expect(screen.queryByText(/has sent a score/)).not.toBeInTheDocument()
    unmount()
    renderDialog(true, { score_status: 'pending' })
    expect(screen.getByText(/One of them has sent a score/)).toBeInTheDocument()
})

it('has a report to dismiss only when a player sent one', () => {
    const { unmount } = renderDialog()

    expect(screen.getByRole('radio', { name: 'Leave the match open' })).toBeInTheDocument()
    unmount()
    renderDialog(false)
    expect(screen.queryByRole('radio', { name: 'Leave the match open' })).not.toBeInTheDocument()
})
