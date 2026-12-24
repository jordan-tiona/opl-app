import { Box, Typography } from '@mui/material'

import type { Player } from '~/lib'

/** How big the league is, and how it rates. */
export const LeagueTotals: React.FC<{ players: Player[] }> = ({ players }) => {
    const ratings = players.map((p) => p.rating)
    const totals = [
        { label: 'players', value: players.length },
        // Each game counts for both of its players
        {
            label: 'games played',
            value: Math.floor(players.reduce((sum, p) => sum + p.games_played, 0) / 2),
        },
        { label: 'top rating', value: ratings.length ? Math.max(...ratings) : 0 },
        {
            label: 'average rating',
            value: ratings.length
                ? Math.round(ratings.reduce((sum, r) => sum + r, 0) / ratings.length)
                : 0,
        },
    ]

    return (
        <Box
            aria-label="League totals"
            component="section"
            sx={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '1px',
                overflow: 'hidden',
                border: 1,
                borderColor: 'divider',
                borderRadius: 4.5,
                // Shows through the gaps, as lines between them
                bgcolor: 'divider',
            }}
        >
            {totals.map(({ label, value }) => (
                <Box key={label} sx={{ px: 2, py: 1.75, bgcolor: 'background.paper' }}>
                    <Typography component="p" sx={{ lineHeight: 1 }} variant="h3">
                        {value}
                    </Typography>
                    <Typography color="text.secondary" variant="body2">
                        {label}
                    </Typography>
                </Box>
            ))}
        </Box>
    )
}
