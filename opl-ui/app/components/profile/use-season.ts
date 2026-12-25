import { getCurrentSession, type Division, type Session } from '~/lib'
import { useDivisionPlayers, usePlayerDivisions, useScores, useSessions } from '~/lib/react-query'

import type { Season } from './season-strip'

/** The session the player is in now, their division in it, and how they're doing. */
export const useSeason = (
    playerId: number,
): { session: Session | null; division: Division | undefined; season: Season | null } => {
    const { data: sessions } = useSessions({ active: true })
    const { data: divisions } = usePlayerDivisions(playerId, true)
    const session = getCurrentSession(
        sessions?.filter((s) => divisions?.some((d) => s.division_ids.includes(d.division_id))) ??
            [],
    )
    const division = divisions?.find((d) => session?.division_ids.includes(d.division_id))
    const { data: players } = useDivisionPlayers(division?.division_id ?? 0)
    const { data: scores } = useScores(session?.session_id ?? 0, division?.division_id)

    if (!session || !division || !players || !scores) {
        return { session, division: division ?? divisions?.[0], season: null }
    }

    // Already in standings order, but players who have left the division are still listed
    const standings = scores.filter((s) => players.some((p) => p.player_id === s.player_id))
    const mine = standings.find((s) => s.player_id === playerId)

    return {
        session,
        division,
        season: {
            rank: mine ? standings.indexOf(mine) + 1 : null,
            players: players.length,
            wins: mine?.wins ?? 0,
            losses: mine?.losses ?? 0,
        },
    }
}
