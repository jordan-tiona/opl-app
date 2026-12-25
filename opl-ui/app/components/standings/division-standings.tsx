import { Alert, Box, Card, CircularProgress, Typography } from '@mui/material'

import type { Player, PlayerScore } from '~/lib'
import { useDivisionPlayers, useScores } from '~/lib/react-query'

import { type StandingsRow, StandingsTable } from './standings-table'

/** Puts the division in standings order. Players who haven't played yet go last, by rating. */
const buildStandings = (players: Player[], scores: PlayerScore[]): StandingsRow[] => {
    const playersById = new Map(players.map((p) => [p.player_id, p]))
    const played = scores.flatMap(({ player_id, score, wins, losses, byes }) => {
        const player = playersById.get(player_id)

        return player ? [{ ...player, stats: { wins, losses, points: score, byes } }] : []
    })
    const playedIds = new Set(scores.map((s) => s.player_id))
    const notPlayed = players
        .filter((p) => !playedIds.has(p.player_id))
        .sort((a, b) => b.rating - a.rating)
        .map((p) => ({ ...p, stats: { wins: 0, losses: 0, points: 0, byes: 0 } }))

    return [...played, ...notPlayed]
}

/** What a page of standings says when it has none. */
export const NoStandings: React.FC<{ children: string }> = ({ children }) => (
    <Card sx={{ p: 3 }}>
        <Typography color="text.secondary">{children}</Typography>
    </Card>
)

export const StandingsLoading: React.FC = () => (
    <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
        <CircularProgress />
    </Box>
)

/** Where everyone in the division stands in a session that's being played. */
export const DivisionStandings: React.FC<{
    sessionId: number
    divisionId: number
    backLabel?: string
}> = ({ sessionId, divisionId, backLabel }) => {
    const { data: players, error: playersError } = useDivisionPlayers(divisionId)
    const { data: scores, error: scoresError } = useScores(sessionId, divisionId)
    const error = playersError ?? scoresError

    if (error) {
        return <Alert severity="error">Failed to load standings: {error.message}</Alert>
    }

    if (!players || !scores) {
        return <StandingsLoading />
    }

    if (players.length === 0) {
        return <NoStandings>No players in this division yet.</NoStandings>
    }

    return (
        <StandingsTable
            backLabel={backLabel}
            players={buildStandings(players, scores)}
            sessionId={sessionId}
        />
    )
}
