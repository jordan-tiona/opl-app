import { Box, CircularProgress, Typography } from '@mui/material'
import { useParams } from 'react-router'

import { ScoringPage } from '~/components/scoring'
import { useAuth } from '~/lib'
import { useMatch, useAllPlayers } from '~/lib/react-query'

export const ScoreRoute: React.FC = () => {
    const { matchId } = useParams<{ matchId: string }>()
    const { user } = useAuth()

    const matchIdNum = Number(matchId)
    const { data: match, isLoading: matchLoading } = useMatch(matchIdNum)
    const { data: players, isLoading: playersLoading } = useAllPlayers()

    const isLoading = matchLoading || playersLoading

    if (isLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
                <CircularProgress />
            </Box>
        )
    }

    if (!match) {
        return (
            <Typography color="text.secondary" sx={{ textAlign: 'center', py: 8 }}>
                Match not found.
            </Typography>
        )
    }

    const currentPlayerId = user?.player_id ?? 0

    if (currentPlayerId !== match.player1_id && currentPlayerId !== match.player2_id) {
        return (
            <Typography color="text.secondary" sx={{ textAlign: 'center', py: 8 }}>
                You are not a participant in this match.
            </Typography>
        )
    }

    const me = players?.find((p) => p.player_id === currentPlayerId)
    const opponentId = match.player1_id === currentPlayerId ? match.player2_id : match.player1_id
    const opponent = players?.find((p) => p.player_id === opponentId)

    if (!me || !opponent) {
        return (
            <Typography color="text.secondary" sx={{ textAlign: 'center', py: 8 }}>
                Could not load player data.
            </Typography>
        )
    }

    return <ScoringPage match={match} me={me} opponent={opponent} />
}

export default ScoreRoute
