import type { GameInput, PlayerRecord, Strike } from './types'
import { parseUtc } from './utils'

/** The positions of the games two score entries disagree on, including games only one has. */
export const differingGames = (a: GameInput[], b: GameInput[]): number[] =>
    Array.from({ length: Math.max(a.length, b.length) }, (_, i) => i).filter(
        (i) =>
            a[i]?.winner_id !== b[i]?.winner_id || a[i]?.balls_remaining !== b[i]?.balls_remaining,
    )

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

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
