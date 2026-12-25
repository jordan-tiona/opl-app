import { groupHomeMatches } from '~/lib'
import { createMatch, createPayment } from '~/test'

// Wednesday of the week of Dec 14, 2026
const NOW = new Date(2026, 11, 16, 12)

const match = (match_id: number, day: number, overrides = {}) =>
    createMatch({
        match_id,
        scheduled_date: `2026-12-${String(day).padStart(2, '0')}T00:00:00`,
        ...overrides,
    })
const group = (matches: ReturnType<typeof match>[], payments = [] as ReturnType<typeof createPayment>[]) => {
    const { next, ...lists } = groupHomeMatches(matches, payments, NOW)

    return {
        next: next?.match_id ?? null,
        ...Object.fromEntries(Object.entries(lists).map(([k, v]) => [k, v.map((m) => m.match_id)])),
    }
}

describe('groupHomeMatches', () => {
    it('splits the matches by week', () => {
        const matches = [match(5, 28), match(4, 21), match(3, 14), match(1, 1), match(2, 7)]

        expect(group(matches)).toEqual({
            needsYou: [],
            thisWeek: [3],
            next: null,
            played: [2, 1],
            comingUp: [4, 5],
        })
    })

    it('puts unpaid dues and scores to fix from earlier weeks first', () => {
        const unpaid = match(1, 1, { score_status: 'confirmed' })
        const mismatch = match(2, 7, { score_status: 'needs_review' })
        const disputed = match(3, 7, { score_status: 'disputed' })
        const notAccepted = match(4, 8, { score_status: 'pending' })

        expect(group([unpaid, mismatch, disputed, notAccepted])).toMatchObject({
            needsYou: [1, 2, 4],
            played: [3],
        })
    })

    it('keeps an unplayed match through the Monday after, to report a no-show', () => {
        const unplayed = match(1, 16)
        const on = (day: number, hour: number) =>
            groupHomeMatches([unplayed], [], new Date(2026, 11, day, hour))

        expect(on(20, 23).thisWeek).toEqual([unplayed])
        expect(on(21, 23)).toMatchObject({ needsYou: [unplayed], played: [] })
        expect(on(22, 0)).toMatchObject({ needsYou: [], played: [unplayed] })
    })

    it("leaves a match alone once this player's part is done", () => {
        const waiting = match(1, 7, { score_status: 'confirmed' })

        for (const status of ['player_pending', 'confirmed'] as const) {
            expect(group([waiting], [createPayment({ status })])).toMatchObject({
                needsYou: [],
                played: [1],
            })
        }

        expect(group([{ ...waiting, incompleted: true }])).toMatchObject({ needsYou: [] })
    })

    it('offers the next match in a week with a bye, or without one at all', () => {
        const later = [match(2, 21, { is_bye: true }), match(3, 28)]

        expect(group([match(1, 14, { is_bye: true }), ...later])).toMatchObject({
            thisWeek: [1],
            next: 3,
            comingUp: [2],
        })
        expect(group(later)).toMatchObject({ thisWeek: [], next: 3 })
        expect(group([])).toMatchObject({ thisWeek: [], next: null })
    })
})
