import { getMatchIcons, type Match } from '~/lib'
import { createMatch, createPayment } from '~/test'

// The match is the week of Monday Dec 14, 2026. Its chat opens a week earlier.
const DURING = new Date(2026, 11, 16, 12)
const WEEK_BEFORE = new Date(2026, 11, 9, 12)
const TWO_WEEKS_BEFORE = new Date(2026, 11, 2, 12)

type Context = Parameters<typeof getMatchIcons>[1]

const names = (match: Match, context: Context = { dues: 10 }, now = DURING) =>
    getMatchIcons(match, context, now).map((icon) => icon.name)

describe('getMatchIcons', () => {
    it('shows nothing for a bye', () => {
        expect(names(createMatch({ is_bye: true }))).toEqual([])
    })

    it('offers the chat and score entry during the match week', () => {
        expect(names(createMatch())).toEqual(['chat', 'enter-score'])
    })

    it('opens the chat the week before, but not score entry', () => {
        expect(names(createMatch(), { dues: 10 }, WEEK_BEFORE)).toEqual(['chat'])
        expect(names(createMatch(), { dues: 10 }, TWO_WEEKS_BEFORE)).toEqual([])
    })

    it('marks a chat with unread messages', () => {
        const [chat] = getMatchIcons(createMatch(), { dues: 10, unread: true }, DURING)

        expect(chat).toMatchObject({ name: 'chat', dot: true, opens: 'chat' })
    })

    it('shows where the score stands', () => {
        expect(names(createMatch({ score_status: 'pending' }))).toContain('score-pending')
        expect(names(createMatch({ score_status: 'needs_review' }))).toContain('scores-differ')
        expect(names(createMatch({ score_status: 'disputed' }))).toContain('disputed')
        expect(names(createMatch({ score_status: 'confirmed' }))).toContain('score-confirmed')
    })

    it("lets players open a score that is pending or doesn't match, but not one an admin has", () => {
        const opens = (status: Match['score_status']) =>
            getMatchIcons(createMatch({ score_status: status }), { dues: 10 }, DURING).find(
                (icon) => icon.name !== 'chat',
            )?.opens

        expect(opens('pending')).toBe('score')
        expect(opens('needs_review')).toBe('score')
        expect(opens('disputed')).toBeUndefined()
        expect(opens('confirmed')).toBeUndefined()
    })

    it('asks for dues once the score is confirmed', () => {
        expect(names(createMatch({ score_status: 'confirmed' }))).toEqual([
            'chat',
            'score-confirmed',
            'pay-dues',
        ])
    })

    it("doesn't ask for dues before the score is confirmed, or when there are none", () => {
        expect(names(createMatch({ score_status: 'pending' }))).not.toContain('pay-dues')
        expect(names(createMatch({ score_status: 'confirmed' }), { dues: 0 })).not.toContain(
            'pay-dues',
        )
    })

    it('shows dues that were reported or confirmed', () => {
        const match = createMatch({ score_status: 'confirmed' })
        const reported = createPayment({ status: 'player_pending' })
        const confirmed = createPayment({ status: 'confirmed' })

        expect(names(match, { dues: 10, myPayment: reported })).toContain('payment-pending')
        expect(names(match, { dues: 10, myPayment: confirmed })).toContain('dues-paid')
    })

    it('stops offering score entry once the week is over', () => {
        expect(names(createMatch(), { dues: 10 }, new Date(2026, 11, 21, 12))).toEqual([])
    })
})
