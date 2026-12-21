import { needsRulesAgreement, RULES_UPDATED } from '~/lib'
import { createMockUser } from '~/test'

describe('needsRulesAgreement', () => {
    it('asks a player who has never agreed', () => {
        expect(needsRulesAgreement(createMockUser({ rules_accepted_at: null }))).toBe(true)
    })

    it('asks again when the rules changed after they agreed', () => {
        expect(
            needsRulesAgreement(createMockUser({ rules_accepted_at: '2026-01-05T18:30:00' })),
        ).toBe(true)
    })

    it("doesn't ask once they've agreed to the current rules", () => {
        const sameDay = `${RULES_UPDATED}T00:00:01`

        expect(needsRulesAgreement(createMockUser({ rules_accepted_at: sameDay }))).toBe(false)
        expect(
            needsRulesAgreement(createMockUser({ rules_accepted_at: '2099-01-01T00:00:00' })),
        ).toBe(false)
    })

    it("doesn't ask admins, accounts without a player, or no one", () => {
        expect(
            needsRulesAgreement(createMockUser({ is_admin: true, rules_accepted_at: null })),
        ).toBe(false)
        expect(
            needsRulesAgreement(createMockUser({ player_id: null, rules_accepted_at: null })),
        ).toBe(false)
        expect(needsRulesAgreement(null)).toBe(false)
    })
})
