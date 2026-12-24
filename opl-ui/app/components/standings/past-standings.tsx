import { Alert, Box, Typography } from '@mui/material'

import type { Session } from '~/lib'
import { useSessionStandings } from '~/lib/react-query'

import { NoStandings, StandingsLoading } from './division-standings'
import { StandingsTable } from './standings-table'

/** Divisions next to each other, where there's room for their tables. */
export const standingsGridSx = {
    display: 'grid',
    alignItems: 'start',
    gap: 3,
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 520px), 1fr))',
    maxWidth: 1360,
} as const

/** The final standings of a session that has ended */
export const PastStandings: React.FC<{ session: Session }> = ({ session }) => {
    const { data: divisions, error } = useSessionStandings(session.session_id)

    if (error) {
        return <Alert severity="error">Failed to load standings: {error.message}</Alert>
    }

    if (!divisions) {
        return <StandingsLoading />
    }

    if (divisions.length === 0) {
        return <NoStandings>No matches were played in this session.</NoStandings>
    }

    return (
        <Box sx={standingsGridSx}>
            {divisions.map((division) => (
                <section key={division.division_id}>
                    <Typography component="h2" sx={{ mb: 1.25 }} variant="h5">
                        {division.division_name}
                    </Typography>
                    <StandingsTable
                        players={division.standings.map(
                            ({ player_id, first_name, last_name, score, wins, losses, byes }) => ({
                                player_id,
                                first_name,
                                last_name,
                                stats: { wins, losses, points: score, byes },
                            }),
                        )}
                        sessionId={session.session_id}
                    />
                </section>
            ))}
        </Box>
    )
}
