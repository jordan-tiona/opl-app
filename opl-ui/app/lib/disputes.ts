import type { GameInput, Match, PlayerRecord, Strike } from './types'
import { parseUtc } from './utils'

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** The positions of the games two score entries disagree on, including games only one has. */
export const differingGames = (a: GameInput[], b: GameInput[]): number[] =>
    Array.from({ length: Math.max(a.length, b.length) }, (_, i) => i).filter(
        (i) =>
            a[i]?.winner_id !== b[i]?.winner_id || a[i]?.balls_remaining !== b[i]?.balls_remaining,
    )

/** What two score entries disagree on, to follow "They disagree on". Null when they match. */
export const describeDifference = (a: GameInput[], b: GameInput[]): string | null => {
    const different = differingGames(a, b)
    const winners = different.filter((i) => a[i] && b[i] && a[i].winner_id !== b[i].winner_id)

    if (different.length === 0) {
        return null
    }

    if (winners.length > 0) {
        return `who won ${count(winners.length, 'game', 'games')}`
    }

    return a.length === b.length
        ? `the balls left in ${count(different.length, 'game', 'games')}`
        : 'how many games they played'
}

/** What happens to scores that still don't match after 24 hours */
export const DISPUTE_RULES = [
    'If you only disagree on how many balls were left in one game, the closer score is used.',
    'If you disagree on who won one game, the match is voided and you both get a strike.',
    'Anything else goes to the league admin.',
]

/** e.g. "2 disputes · 1 fixed mismatch · 1 active strike" */
export const describeRecord = (record: PlayerRecord): string =>
    [
        count(record.disputes, 'dispute', 'disputes'),
        count(record.mismatches, 'fixed mismatch', 'fixed mismatches'),
        count(record.strikes.filter((s) => s.active).length, 'active strike', 'active strikes'),
    ].join(' · ')

export const strikeState = (strike: Strike): 'Active' | 'Expired' | 'Removed' =>
    strike.removed_at ? 'Removed' : strike.active ? 'Active' : 'Expired'

/** e.g. "Dec 21, 2026" */
export const formatDay = (timestamp: string): string =>
    parseUtc(timestamp).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    })

/** A match the rules voided because the players disagreed on who won a game. */
export const isVoidedByRule = (match: Match): boolean =>
    match.incompleted && match.dispute_outcome === 'voided' && !match.completed

/** Whether an admin can still settle the match's score: it has scores that don't agree, or the
 * rules voided it and the admin may want to overturn that. */
export const isUnsettled = (match: Match): boolean =>
    !match.completed &&
    !match.is_bye &&
    ((!!match.score_status && match.score_status !== 'confirmed') || isVoidedByRule(match))
