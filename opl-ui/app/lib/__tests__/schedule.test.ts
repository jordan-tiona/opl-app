import {
    describeSchedule,
    getSuggestedStartDate,
    getSuggestedWeeks,
    isChatOpenForWeekOf,
    planSchedule,
} from '~/lib'

describe('planSchedule', () => {
    it('plays part of the field when the session is short', () => {
        expect(planSchedule(20, 16)).toEqual({
            cycleWeeks: 19,
            fullCycles: 0,
            extraWeeks: 16,
            minMatches: 16,
            maxMatches: 16,
        })
    })

    it('gives some players of an odd division a bye', () => {
        expect(planSchedule(19, 16)).toMatchObject({ minMatches: 15, maxMatches: 16 })
    })

    it('gives everyone the same byes when the cycles come out even', () => {
        expect(planSchedule(9, 18)).toMatchObject({ fullCycles: 2, minMatches: 16, maxMatches: 16 })
    })

    it('adds rematch weeks past a full cycle', () => {
        expect(planSchedule(10, 16)).toMatchObject({ cycleWeeks: 9, fullCycles: 1, extraWeeks: 7 })
    })
})

describe('isChatOpenForWeekOf', () => {
    it('covers this week and the next', () => {
        const wednesday = new Date(2027, 1, 17, 12)

        expect(isChatOpenForWeekOf('2027-02-15', wednesday)).toBe(true)
        expect(isChatOpenForWeekOf('2027-02-28', wednesday)).toBe(true)
        expect(isChatOpenForWeekOf('2027-03-01', wednesday)).toBe(false)
    })
})

describe('getSuggestedStartDate', () => {
    // The session starts on Tuesday, February 16
    const suggest = (month: number, day: number, hour = 12) =>
        getSuggestedStartDate('2027-02-16', '2027-06-01', new Date(2027, month - 1, day, hour))

    it('keeps the start date until the first week starts', () => {
        expect(suggest(1, 5)).toBe('2027-02-16')
        expect(suggest(2, 14, 23)).toBe('2027-02-16')
    })

    it("is the Monday after next from then on, to keep next week's matches", () => {
        expect(suggest(2, 15, 0)).toBe('2027-03-01')
        expect(suggest(2, 21, 23)).toBe('2027-03-01')
        expect(suggest(3, 1)).toBe('2027-03-15')
        expect(suggest(5, 23)).toBe('2027-05-31')
    })

    it('is next Monday when the session ends before that', () => {
        expect(suggest(5, 24)).toBe('2027-05-31')
        expect(suggest(6, 20)).toBe('2027-06-21')
    })

    it('is empty without a schedule', () => {
        expect(getSuggestedStartDate(null, null)).toBe('')
    })
})

describe('getSuggestedWeeks', () => {
    // 16 weeks, from Tuesday, February 16 to Tuesday, June 1. The clocks change in March.
    const suggest = (startDate: string, now = new Date(2027, 1, 17, 12)) =>
        getSuggestedWeeks(startDate, '2027-02-16', '2027-06-01', now)

    it('is a whole session until it starts', () => {
        expect(suggest('2027-02-16', new Date(2027, 0, 5))).toBe(16)
        expect(suggest('2027-03-01', new Date(2027, 0, 5))).toBe(16)
        expect(getSuggestedWeeks('', null, null)).toBe(16)
    })

    it('is the rest of the session from then on', () => {
        expect(suggest('2027-02-22')).toBe(15)
        expect(suggest('2027-03-01')).toBe(14)
        expect(suggest('2027-03-31')).toBe(10)
        expect(suggest('2027-05-31')).toBe(1)
        expect(suggest('2027-06-21')).toBe(1)
        expect(suggest('')).toBe(16)
    })

    it('is never more than the longest schedule', () => {
        expect(suggest('0202-03-01')).toBe(52)
    })
})

describe('describeSchedule', () => {
    it.each([
        [20, 16, '16 matches each, no rematches (everyone once takes 19 weeks)'],
        [19, 16, '15–16 matches each, with byes, no rematches (everyone once takes 19 weeks)'],
        [10, 9, '9 matches each: everyone once'],
        [10, 16, '16 matches each: everyone once, then 7 weeks of rematches'],
        [10, 18, '18 matches each: everyone twice'],
        [11, 23, '20–21 matches each, with byes: everyone twice, then 1 week of rematches'],
        [4, 16, '16 matches each: everyone 5 times, then 1 week of rematches'],
        [1, 16, 'Not enough players to schedule'],
        [10, 0, 'No matches'],
    ])('%i players over %i weeks', (players, weeks, text) => {
        expect(describeSchedule(players, weeks)).toBe(text)
    })

    it("doesn't count rematches or each player's byes partway through a session", () => {
        expect(describeSchedule(8, 12, true)).toBe('12 matches each, starting with new opponents')
        expect(describeSchedule(9, 12, true)).toBe(
            '12 weeks, with one bye a week, starting with new opponents',
        )
    })
})
