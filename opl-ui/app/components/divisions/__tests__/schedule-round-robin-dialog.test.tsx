import { jest } from '@jest/globals'
import { fireEvent } from '@testing-library/react'

import type { Division, Match, PreviewMatch, ScheduleInput, SchedulePreview } from '~/lib'

const previewRoundRobin = jest.fn<(input: ScheduleInput) => Promise<SchedulePreview>>()
const scheduleRoundRobin = jest.fn<(input: ScheduleInput) => Promise<Match[]>>()

jest.unstable_mockModule('~/lib/env', () => ({ env: {}, DEMO_MODE: false }))
jest.unstable_mockModule('~/lib/api', () => ({
    api: {
        divisions: {
            getPlayers: async () => [1, 2, 3, 4, 5].map((player_id) => createPlayer({ player_id })),
        },
        matches: { previewRoundRobin, scheduleRoundRobin },
        sessions: { forfeits: async () => [{ player_id: 5 }] },
    },
}))

const { ScheduleRoundRobinDialog } = await import('../schedule-round-robin-dialog')
const { getSuggestedStartDate } = await import('~/lib')
const { createPlayer, renderWithProviders, screen, userEvent, waitFor, within } = await import(
    '~/test'
)

const division = (division_id: number, name: string) =>
    ({ division_id, name, active: true }) as Division

const nameOf = (id: number) => `${['Ann', 'Ben', 'Cal', 'Dee', 'Eve'][id - 1]} Lee`

const match = (
    day: string,
    player1_id: number,
    player2_id: number | null,
    division_id = 1,
): PreviewMatch => ({
    division_id,
    player1_id,
    player1_name: nameOf(player1_id),
    player2_id,
    player2_name: player2_id === null ? null : nameOf(player2_id),
    week: day === '2027-02-15' ? 6 : 7,
    is_bye: player2_id === null,
    is_weekly: true,
    scheduled_date: `${day}T00:00:00`,
})

const tuesday = { division_id: 1, name: 'Tuesday' }
const friday = { division_id: 2, name: 'Friday' }

const preview: SchedulePreview = {
    divisions: [tuesday],
    matches: [
        match('2027-02-15', 3, null),
        match('2027-02-15', 1, 2),
        match('2027-02-22', 2, 3),
        match('2027-02-22', 1, null),
    ],
    replaced: 0,
    emails: 3,
    unpaid: [],
    seed: 11,
    fingerprint: 'abc',
}

const onClose = jest.fn()

const open = async (divisions = [division(1, 'Tuesday')], sessionEnd = '2026-03-09') => {
    renderWithProviders(
        <ScheduleRoundRobinDialog
            divisions={divisions}
            sessionEnd={sessionEnd}
            sessionId={3}
            sessionStart="2026-03-02"
            onClose={onClose}
        />,
    )

    const button = screen.getByRole('button', { name: 'Preview Schedule' })

    await waitFor(() => expect(button).toBeEnabled())

    return button
}

const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))

const openDivisions = () => userEvent.click(screen.getByRole('combobox', { name: 'Divisions' }))
const option = (name: string | RegExp) => screen.getByRole('option', { name })

describe('ScheduleRoundRobinDialog', () => {
    beforeEach(() => {
        jest.clearAllMocks()
        previewRoundRobin.mockResolvedValue(preview)
        scheduleRoundRobin.mockResolvedValue([])
    })

    it('starts next Monday mid-session, and leaves out players who forfeited', async () => {
        await open()
        expect(await screen.findByText(/\(4 players\)/)).toBeInTheDocument()

        const nextMonday = getSuggestedStartDate('2026-03-02', '2026-03-09')

        expect(screen.getByLabelText(/Start Date/)).toHaveValue(nextMonday)
        await click('Preview Schedule')
        await waitFor(() => expect(previewRoundRobin).toHaveBeenCalled())
        expect(previewRoundRobin.mock.calls[0][0]).toMatchObject({
            session_id: 3,
            weeks: 1,
            start_date: `${nextMonday}T00:00:00`,
        })
    })

    it('ends when the session did if it starts later, until the weeks are changed', async () => {
        await open(undefined, '2099-03-16')

        const start = screen.getByLabelText(/Start Date/)

        fireEvent.change(start, { target: { value: '2099-03-02' } })
        expect(screen.getByLabelText(/Weeks/)).toHaveValue(3)
        expect(screen.getByText('Matches before the week of Mar 2 stay the same.')).toBeVisible()
        fireEvent.change(start, { target: { value: '2099-03-09' } })
        expect(screen.getByLabelText(/Weeks/)).toHaveValue(2)

        fireEvent.change(screen.getByLabelText(/Weeks/), { target: { value: '5' } })
        fireEvent.change(start, { target: { value: '2099-03-02' } })
        expect(screen.getByLabelText(/Weeks/)).toHaveValue(5)
    })

    it('says when players may have made plans', async () => {
        await open()
        expect(screen.getByText(/Players can already chat about that week's matches/)).toBeVisible()
    })

    it('schedules only the chosen divisions', async () => {
        const button = await open([division(1, 'Tuesday'), division(2, 'Friday')])

        await openDivisions()
        await userEvent.click(option(/^Friday/))
        await userEvent.keyboard('{Escape}')
        expect(screen.getByRole('combobox', { name: 'Divisions' })).toHaveTextContent(/^Tuesday$/)
        // What the only one left gets
        expect(await screen.findByText(/^Tuesday \(4 players\)/)).toBeVisible()
        await userEvent.click(button)
        await click('Schedule 2 Matches')
        await waitFor(() => expect(scheduleRoundRobin).toHaveBeenCalled())
        expect(previewRoundRobin.mock.calls[0][0].division_ids).toEqual([1])
        expect(scheduleRoundRobin.mock.calls[0][0].division_ids).toEqual([1])
    })

    it('needs a division, and leaves the list out when all are chosen', async () => {
        const button = await open([division(1, 'Tuesday'), division(2, 'Friday')])
        const field = screen.getByRole('combobox', { name: 'Divisions' })

        expect(field).toHaveTextContent('All divisions')
        await openDivisions()
        expect(option('All Divisions')).toHaveAttribute('aria-selected', 'true')
        await userEvent.click(option('All Divisions'))
        expect(button).toBeDisabled()
        expect(screen.getByText('Choose at least one division.')).toBeInTheDocument()

        // Choosing each of them is the same as choosing all
        await userEvent.click(option(/^Tuesday/))
        expect(option('All Divisions')).toHaveAttribute('aria-selected', 'false')
        await userEvent.click(option(/^Friday/))
        expect(option('All Divisions')).toHaveAttribute('aria-selected', 'true')
        await userEvent.keyboard('{Escape}')
        await userEvent.click(button)
        await waitFor(() => expect(previewRoundRobin).toHaveBeenCalled())
        expect(previewRoundRobin.mock.calls[0][0]).not.toHaveProperty('division_ids')
    })

    it('removes a division with the X on its chip, without opening the list', async () => {
        const button = await open(
            ['Tuesday', 'Friday', 'Sunday'].map((name, i) => division(i + 1, name)),
        )
        const field = screen.getByRole('combobox', { name: 'Divisions' })

        await userEvent.click(screen.getByTestId('Remove All divisions'))
        expect(screen.getByText('Choose at least one division.')).toBeInTheDocument()
        await openDivisions()
        await userEvent.click(option(/^Tuesday/))
        await userEvent.click(option(/^Sunday/))
        await userEvent.keyboard('{Escape}')
        await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument())

        await userEvent.click(screen.getByTestId('Remove Tuesday'))
        expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
        expect(field).toHaveTextContent(/^Sunday$/)
        await userEvent.click(button)
        await waitFor(() => expect(previewRoundRobin).toHaveBeenCalled())
        expect(previewRoundRobin.mock.calls[0][0].division_ids).toEqual([3])
    })

    it('shows every week before scheduling exactly that', async () => {
        await userEvent.click(await open())

        const list = await screen.findByRole('region', { name: 'Matches by week' })

        expect(screen.getByText('Feb 15, 2027 – Feb 22, 2027, race to 3')).toBeInTheDocument()
        expect(within(list).getAllByRole('heading').map((h) => h.textContent)).toEqual([
            'Week 6 Feb 15 – Feb 21',
            'Week 7 Feb 22 – Feb 28',
        ])
        expect(within(list).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
            'Ann Lee vs Ben Lee',
            'Cal Lee has a bye',
            'Ben Lee vs Cal Lee',
            'Ann Lee has a bye',
        ])
        expect(screen.queryByText(/This replaces/)).not.toBeInTheDocument()
        expect(scheduleRoundRobin).not.toHaveBeenCalled()

        await click('Schedule 2 Matches')
        await waitFor(() => expect(onClose).toHaveBeenCalled())
        expect(scheduleRoundRobin.mock.calls[0][0]).toMatchObject({
            session_id: 3,
            seed: 11,
            fingerprint: 'abc',
            send_email: true,
        })
        expect(screen.getByText(/The emails are on their way/)).toBeInTheDocument()
    })

    it('can leave out the emails, and remembers that', async () => {
        await userEvent.click(await open())
        await userEvent.click(
            await screen.findByRole('switch', { name: 'Email 3 players their schedule' }),
        )
        await click('Back')
        await click('Preview Schedule')
        expect(
            await screen.findByRole('switch', { name: 'Email 3 players their schedule' }),
        ).not.toBeChecked()

        await click('Schedule 2 Matches')
        await waitFor(() => expect(scheduleRoundRobin).toHaveBeenCalled())
        expect(scheduleRoundRobin.mock.calls[0][0].send_email).toBe(false)
        expect(await screen.findByText('Successfully scheduled 0 matches')).toBeInTheDocument()
    })

    it('has nothing to send when no one can be emailed', async () => {
        previewRoundRobin.mockResolvedValue({ ...preview, emails: 0 })
        await userEvent.click(await open())

        const toggle = await screen.findByRole('switch', { name: 'No players to email' })

        expect(toggle).toBeDisabled()
        expect(toggle).not.toBeChecked()
        await click('Schedule 2 Matches')
        await waitFor(() => expect(scheduleRoundRobin).toHaveBeenCalled())
        expect(scheduleRoundRobin.mock.calls[0][0].send_email).toBe(false)
    })

    it('schedules the last one shown after shuffling', async () => {
        await userEvent.click(await open())
        await screen.findByRole('button', { name: 'Shuffle' })
        previewRoundRobin.mockResolvedValue({
            ...preview,
            matches: [match('2027-02-15', 3, 4)],
            seed: 12,
        })
        await click('Shuffle')
        expect(await screen.findByText('Cal Lee vs Dee Lee')).toBeInTheDocument()
        await click('Schedule 1 Match')
        await waitFor(() => expect(scheduleRoundRobin).toHaveBeenCalled())
        expect(scheduleRoundRobin.mock.calls[0][0].seed).toBe(12)
    })

    it('lists who has not paid to join, and can leave them out', async () => {
        const unpaid: SchedulePreview['unpaid'] = [
            { player_id: 3, name: 'Cal Lee', status: 'unpaid' },
            { player_id: 4, name: 'Dee Lee', status: 'player_pending' },
        ]

        previewRoundRobin.mockResolvedValue({ ...preview, unpaid })
        await userEvent.click(await open())
        expect(
            await screen.findByRole('group', { name: "2 players haven't paid to join" }),
        ).toBeInTheDocument()
        expect(screen.getByLabelText('Dee Lee (sent, not confirmed)')).toBeChecked()

        previewRoundRobin.mockResolvedValue({
            ...preview,
            unpaid,
            matches: [match('2027-02-15', 1, 2)],
            seed: 12,
        })
        await userEvent.click(screen.getByLabelText('Cal Lee'))
        await waitFor(() => expect(screen.getByLabelText('Cal Lee')).not.toBeChecked())
        expect(previewRoundRobin.mock.lastCall![0].excluded_player_ids).toEqual([3])

        await click('Schedule 1 Match')
        await waitFor(() => expect(scheduleRoundRobin).toHaveBeenCalled())
        expect(scheduleRoundRobin.mock.calls[0][0]).toMatchObject({
            excluded_player_ids: [3],
            seed: 12,
        })
    })

    it("can't change the settings while the preview for them loads", async () => {
        let fail = (_: Error) => {}

        previewRoundRobin.mockReturnValue(new Promise((_, reject) => { fail = reject }))
        await userEvent.click(await open([division(1, 'Tuesday'), division(2, 'Friday')]))

        const fields = [/Start Date/, /Race to/, /Weeks/].map((name) => screen.getByLabelText(name))
        const divisions = screen.getByRole('combobox', { name: 'Divisions' })

        fields.forEach((field) => expect(field).toBeDisabled())
        expect(divisions).toHaveAttribute('aria-disabled', 'true')
        // The X is on the chip, which the field doesn't turn off by itself
        expect(screen.getByText('All divisions').parentElement).toHaveClass('Mui-disabled')

        fail(new Error('Try again'))
        expect(await screen.findByText('Try again')).toBeInTheDocument()
        fields.forEach((field) => expect(field).toBeEnabled())
        expect(divisions).not.toHaveAttribute('aria-disabled')
    })

    it('goes back to the settings as they were', async () => {
        const button = await open()

        await userEvent.clear(screen.getByLabelText(/Weeks/))
        await userEvent.type(screen.getByLabelText(/Weeks/), '2')

        const weeks = (screen.getByLabelText(/Weeks/) as HTMLInputElement).value

        await userEvent.click(button)
        await screen.findByRole('button', { name: 'Back' })
        await click('Back')
        expect(screen.getByLabelText(/Weeks/)).toHaveValue(Number(weeks))
    })

    it('warns about what it replaces, and divisions it leaves out', async () => {
        previewRoundRobin.mockResolvedValue({
            ...preview,
            divisions: [tuesday, { division_id: 2, name: 'Empty' }],
            replaced: 45,
        })
        await userEvent.click(await open())
        expect(await screen.findByText(/45 unplayed matches, counting byes/)).toBeInTheDocument()
        expect(screen.getByText('Not enough players to schedule: Empty')).toBeInTheDocument()
        expect(screen.queryByLabelText('Division')).not.toBeInTheDocument()
    })

    it('shows one division at a time', async () => {
        previewRoundRobin.mockResolvedValue({
            ...preview,
            divisions: [tuesday, friday],
            matches: [...preview.matches, match('2027-02-15', 4, 5, 2)],
        })
        // Friday was added since the page loaded, so only the preview knows about it
        await userEvent.click(await open())
        expect(await screen.findByText('Ann Lee vs Ben Lee')).toBeInTheDocument()
        expect(screen.queryByText('Dee Lee vs Eve Lee')).not.toBeInTheDocument()

        await userEvent.click(screen.getByRole('combobox', { name: 'Division' }))
        await userEvent.click(screen.getByRole('option', { name: 'Friday' }))
        expect(screen.getByText('Dee Lee vs Eve Lee')).toBeInTheDocument()
        expect(screen.queryByText('Ann Lee vs Ben Lee')).not.toBeInTheDocument()
        // The button counts every division
        expect(screen.getByRole('button', { name: 'Schedule 3 Matches' })).toBeInTheDocument()

        // Without enough players any more
        previewRoundRobin.mockResolvedValue({ ...preview, divisions: [tuesday, friday] })
        await click('Shuffle')
        expect(await screen.findByText('Ann Lee vs Ben Lee')).toBeInTheDocument()
        expect(screen.getByText('Not enough players to schedule: Friday')).toBeInTheDocument()
    })
})
