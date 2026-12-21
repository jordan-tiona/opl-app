import { createMatch } from '~/test/fixtures'

import {
    describeRecord,
    differingGames,
    isUnsettled,
    needsAdminLook,
    strikeState,
} from '../disputes'
import type { PlayerRecord, Strike } from '../types'

const game = (winner_id: number, balls_remaining: number) => ({
    winner_id,
    loser_id: winner_id === 1 ? 2 : 1,
    balls_remaining,
})

const strike = (fields: Partial<Strike> = {}): Strike => ({
    strike_id: 1,
    player_id: 1,
    match_id: 5,
    reason: 'Score dispute in match #5',
    given_at: '2026-12-01T12:00:00',
    given_by_user_id: 1,
    removed_at: null,
    expires_at: '2027-06-02T12:00:00',
    active: true,
    ...fields,
})

describe('differingGames', () => {
    it('finds the games with a different winner or balls left', () => {
        const mine = [game(1, 3), game(2, 1), game(1, 2)]

        expect(differingGames(mine, mine)).toEqual([])
        expect(differingGames(mine, [game(1, 3), game(1, 1), game(1, 4)])).toEqual([1, 2])
    })

    it('counts games only one player entered', () => {
        expect(
            differingGames([game(1, 3), game(1, 3)], [game(1, 3), game(1, 3), game(2, 1)]),
        ).toEqual([2])
    })
})

describe('describeRecord', () => {
    const record = (fields: Partial<PlayerRecord>): PlayerRecord => ({
        player_id: 1,
        mismatches: 0,
        disputes: 0,
        strikes: [],
        ...fields,
    })

    it('counts disputes, fixed mismatches and only active strikes', () => {
        expect(describeRecord(record({}))).toBe(
            '0 disputes · 0 fixed mismatches · 0 active strikes',
        )
        expect(
            describeRecord(
                record({
                    disputes: 1,
                    mismatches: 2,
                    strikes: [strike(), strike({ active: false })],
                }),
            ),
        ).toBe('1 dispute · 2 fixed mismatches · 1 active strike')
    })
})

describe('strikeState', () => {
    it('tells removed strikes from expired ones', () => {
        expect(strikeState(strike())).toBe('Active')
        expect(strikeState(strike({ active: false }))).toBe('Expired')
        expect(strikeState(strike({ active: false, removed_at: '2026-12-02T12:00:00' }))).toBe(
            'Removed',
        )
    })
})

describe('which disputes need the admin', () => {
    const now = new Date('2026-12-21T12:00:00Z')
    const voided = (disputed_at: string) =>
        createMatch({ incompleted: true, dispute_outcome: 'voided', disputed_at })

    it('shows disputes, and matches the rules voided in the past week', () => {
        expect(needsAdminLook(createMatch({ score_status: 'disputed' }), now)).toBe(true)
        expect(needsAdminLook(voided('2026-12-18T12:00:00'), now)).toBe(true)
        expect(needsAdminLook(voided('2026-12-10T12:00:00'), now)).toBe(false)
        expect(needsAdminLook(createMatch({ score_status: 'needs_review' }), now)).toBe(false)
        // Marked not played by the admin
        expect(needsAdminLook(createMatch({ incompleted: true }), now)).toBe(false)
    })

    it('lets the admin settle unsettled scores and overturn voids', () => {
        expect(isUnsettled(createMatch({ score_status: 'needs_review' }))).toBe(true)
        expect(isUnsettled(voided('2026-12-10T12:00:00'))).toBe(true)
        expect(isUnsettled(createMatch({ score_status: 'confirmed' }))).toBe(false)
        expect(isUnsettled(createMatch({ score_status: 'disputed', completed: true }))).toBe(false)
        expect(isUnsettled(createMatch({ incompleted: true, dispute_outcome: 'admin' }))).toBe(
            false,
        )
    })
})
