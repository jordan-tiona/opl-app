import { Alert, Box, CircularProgress, Paper, Typography } from '@mui/material'

import type { Session } from '~/lib'
import { useSessionStandings } from '~/lib/react-query'

import { StandingsTable } from './standings-table'

/** The final standings of a session that has ended */
export const PastStandings: React.FC<{ session: Session; isMobile: boolean }> = ({
    session,
    isMobile,
}) => {
    const { data: divisions, isLoading, error } = useSessionStandings(session.session_id)

    if (error) {
        return <Alert severity="error">Failed to load standings: {error.message}</Alert>
    }

    if (isLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                <CircularProgress />
            </Box>
        )
    }

    if (!divisions?.length) {
        return (
            <Paper sx={{ p: 4, textAlign: 'center' }}>
                <Typography color="text.secondary">
                    No matches were played in this session
                </Typography>
            </Paper>
        )
    }

    return divisions.map((division) => (
        <Box key={division.division_id} sx={{ mb: 4 }}>
            <Typography gutterBottom variant="h6">
                {division.division_name}
            </Typography>
            <StandingsTable
                isMobile={isMobile}
                players={division.standings.map(({ score, wins, losses, byes, ...player }) => ({
                    player_id: player.player_id,
                    first_name: player.first_name,
                    last_name: player.last_name,
                    stats: { wins, losses, points: score, byes },
                }))}
                sessionId={session.session_id}
            />
        </Box>
    ))
}
