import type { Match } from '~/lib/types'
import { formatMatchWeek, getMatchWeight, isAwaitingDues, isChatOpen, isMatchWeek, isPastDue } from '~/lib/utils'

describe('getMatchWeight', () => {
    it('returns [8, 8] for equal ratings', () => {
        expect(getMatchWeight(600, 600)).toEqual([8, 8])
    })

    it('returns [8, 8] for difference <= 50', () => {
        expect(getMatchWeight(650, 600)).toEqual([8, 8])
        expect(getMatchWeight(600, 650)).toEqual([8, 8])
    })

    it('returns [8, 7] for difference 51-100', () => {
        expect(getMatchWeight(700, 600)).toEqual([8, 7])
    })

    it('assigns higher weight to higher-rated player', () => {
        // Player 1 higher rated
        expect(getMatchWeight(700, 600)).toEqual([8, 7])
        // Player 2 higher rated — weights are swapped
        expect(getMatchWeight(600, 700)).toEqual([7, 8])
    })

    it('returns [9, 7] for difference 101-150', () => {
        expect(getMatchWeight(750, 600)).toEqual([9, 7])
    })

    it('returns [9, 6] for difference 151-200', () => {
        expect(getMatchWeight(800, 600)).toEqual([9, 6])
    })

    it('returns [10, 6] for difference 201-250', () => {
        expect(getMatchWeight(850, 600)).toEqual([10, 6])
    })

    it('returns [10, 5] for difference 251-300', () => {
        expect(getMatchWeight(900, 600)).toEqual([10, 5])
    })

    it('returns [11, 5] for difference 301-350', () => {
        expect(getMatchWeight(950, 600)).toEqual([11, 5])
    })

    it('returns [11, 4] for difference 351-400', () => {
        expect(getMatchWeight(1000, 600)).toEqual([11, 4])
    })

    it('returns [12, 4] for difference > 400', () => {
        expect(getMatchWeight(1100, 600)).toEqual([12, 4])
    })
})

describe('match week', () => {
    const tuesday = '2026-12-15T19:00:00'
    const at = (day: number, hour: number) => new Date(2026, 11, day, hour)
    const match = (fields: Partial<Match> = {}) =>
        ({ scheduled_date: tuesday, completed: false, incompleted: false, is_bye: false, score_status: null, ...fields }) as Match

    it('runs from Monday to Sunday', () => {
        expect(isMatchWeek(tuesday, at(13, 23))).toBe(false)
        expect(isMatchWeek(tuesday, at(14, 0))).toBe(true)
        expect(isMatchWeek(tuesday, at(20, 23))).toBe(true)
        expect(isMatchWeek(tuesday, at(21, 0))).toBe(false)
    })

    it('counts a Sunday match in the week that ends that day', () => {
        expect(isMatchWeek('2026-12-20T19:00:00', at(14, 0))).toBe(true)
        expect(isMatchWeek('2026-12-20T19:00:00', at(21, 0))).toBe(false)
    })

    it('makes an unplayed match past due only after Sunday', () => {
        expect(isPastDue(match(), at(17, 12))).toBe(false)
        expect(isPastDue(match(), at(21, 0))).toBe(true)
    })

    it('opens the chat from the Monday before until the end of the match week', () => {
        expect(isChatOpen(match(), at(6, 23))).toBe(false)
        expect(isChatOpen(match(), at(7, 0))).toBe(true)
        expect(isChatOpen(match(), at(20, 23))).toBe(true)
        expect(isChatOpen(match(), at(21, 0))).toBe(false)
        expect(isChatOpen(match({ is_bye: true }), at(15, 0))).toBe(false)
    })

    it('names the week after its Monday', () => {
        expect(formatMatchWeek('2026-12-20T19:00:00')).toBe('Week of Dec 14')
    })

    it('never makes a match waiting for dues past due', () => {
        const played = match({ score_status: 'confirmed' })

        expect(isAwaitingDues(played)).toBe(true)
        expect(isPastDue(played, at(31, 0))).toBe(false)
        expect(isAwaitingDues(match({ score_status: 'confirmed', completed: true }))).toBe(false)
    })
})
