import { groupChats, type MatchChatSummary } from '~/lib'
import { createMatch } from '~/test'

// Wednesday of the week of Dec 14, 2026
const NOW = new Date(2026, 11, 16, 12)

const chat = (match_id: number, scheduled_date: string): MatchChatSummary => ({
    match_id,
    scheduled_date,
    opponent_name: 'Dana Ruiz',
    last_message: 'See you there',
    last_message_at: '2026-12-10T12:00:00Z',
    unread_count: 1,
})

const lastWeek = createMatch({ match_id: 1, scheduled_date: '2026-12-08T19:00:00' })
const thisWeek = createMatch({ match_id: 2, scheduled_date: '2026-12-15T19:00:00' })
const nextWeek = createMatch({ match_id: 3, scheduled_date: '2026-12-22T19:00:00' })
const later = createMatch({ match_id: 4, scheduled_date: '2026-12-29T19:00:00' })
const matches = [later, nextWeek, thisWeek, lastWeek]
const ids = (rows: { matchId: number }[]) => rows.map((r) => r.matchId)

describe('groupChats', () => {
    it('lists the chats that are open, soonest first, before anyone has written', () => {
        const { open } = groupChats([chat(3, nextWeek.scheduled_date)], matches, NOW)

        expect(ids(open)).toEqual([2, 3])
        expect(open.map((c) => c.lastMessage)).toEqual([null, 'See you there'])
    })

    it('lists closed ones only if something was written', () => {
        expect(groupChats([], matches, NOW).past).toEqual([])
        expect(ids(groupChats([chat(1, lastWeek.scheduled_date)], matches, NOW).past)).toEqual([1])
    })

    it('leaves out a match that is over, unless something was written', () => {
        const played = createMatch({ ...thisWeek, completed: true })
        const voided = createMatch({ ...nextWeek, incompleted: true })

        expect(groupChats([], [played, voided], NOW)).toEqual({ open: [], past: [] })
        expect(
            ids(groupChats([chat(2, played.scheduled_date)], [played, voided], NOW).open),
        ).toEqual([2])
    })

    it("keeps a chat open while the scores don't match", () => {
        const fixing = createMatch({ ...lastWeek, score_status: 'needs_review' })

        expect(ids(groupChats([], [fixing], NOW).open)).toEqual([1])
    })
})
