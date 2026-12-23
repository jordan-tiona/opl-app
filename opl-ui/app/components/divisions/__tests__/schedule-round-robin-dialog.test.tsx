import { jest } from '@jest/globals'

import type { Division, ScheduleInput } from '~/lib'

const scheduleRoundRobin = jest.fn(async (_: ScheduleInput) => [])

jest.unstable_mockModule('~/lib/env', () => ({ env: {}, DEMO_MODE: false }))
jest.unstable_mockModule('~/lib/api', () => ({
    api: {
        divisions: {
            getPlayers: async () => [1, 2, 3, 4, 5].map((player_id) => createPlayer({ player_id })),
        },
        matches: { scheduleRoundRobin },
        sessions: { forfeits: async () => [{ player_id: 5 }] },
    },
}))

const { ScheduleRoundRobinDialog } = await import('../schedule-round-robin-dialog')
const { getSuggestedStartDate } = await import('~/lib')
const { createPlayer, renderWithProviders, screen, userEvent, waitFor } = await import('~/test')

describe('ScheduleRoundRobinDialog', () => {
    it('starts next Monday mid-session, and leaves out players who forfeited', async () => {
        const division = { division_id: 1, name: 'Tuesday', active: true } as Division

        renderWithProviders(
            <ScheduleRoundRobinDialog
                open
                divisions={[division]}
                sessionEnd="2026-03-09"
                sessionId={3}
                sessionStart="2026-03-02"
                onClose={() => {}}
            />,
        )
        expect(await screen.findByText(/\(4 players\)/)).toBeInTheDocument()

        const nextMonday = getSuggestedStartDate('2026-03-02')

        expect(screen.getByLabelText(/Start Date/)).toHaveValue(nextMonday)
        await userEvent.click(screen.getByRole('button', { name: 'Generate Schedule' }))
        await waitFor(() => expect(scheduleRoundRobin).toHaveBeenCalled())
        expect(scheduleRoundRobin.mock.calls[0][0]).toMatchObject({
            session_id: 3,
            weeks: 1,
            start_date: `${nextMonday}T00:00:00`,
        })
    })
})
