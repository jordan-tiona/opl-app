import { formatSessionDates, formatTimeOfDay, hasEdits } from '~/lib/utils'

describe('formatSessionDates', () => {
    it('shows the first and last day', () => {
        expect(formatSessionDates({ start_date: '2026-10-19', end_date: '2027-02-15' })).toBe(
            'Oct 19, 2026 – Feb 15, 2027',
        )
    })

    it('says when there is no schedule', () => {
        expect(formatSessionDates({ start_date: null, end_date: null })).toBe(
            'No matches scheduled yet',
        )
    })
})

describe('formatTimeOfDay', () => {
    it('reads times with and without seconds', () => {
        expect(formatTimeOfDay('19:00')).toMatch(/^7:00\sPM$/)
        expect(formatTimeOfDay('09:30:00')).toMatch(/^9:30\sAM$/)
    })
})

describe('hasEdits', () => {
    const saved = { name: 'Fall', dues: 10, division_ids: [1, 2] }

    it('counts only what differs from what is saved', () => {
        expect(hasEdits(saved, {})).toBe(false)
        expect(hasEdits(saved, { name: 'Fall', division_ids: [1, 2] })).toBe(false)
        expect(hasEdits(saved, { dues: 15 })).toBe(true)
        expect(hasEdits(saved, { division_ids: [1] })).toBe(true)
    })
})
