import { EmojiEvents as TrophyIcon, VideogameAsset as GamesIcon, Star as StarIcon } from '@mui/icons-material'
import { Card, CardContent, Grid, Typography } from '@mui/material'

interface StatsCardsProps {
    currentRating: number
    gamesPlayed: number
    matchesWon: number
}

export const StatsCards: React.FC<StatsCardsProps> = ({ currentRating, gamesPlayed, matchesWon }) => {
    const stats = [
        { label: 'Current Rating', value: currentRating, Icon: StarIcon },
        { label: 'Games Played', value: gamesPlayed, Icon: GamesIcon },
        { label: 'Matches Won', value: matchesWon, Icon: TrophyIcon },
    ]

    // Three across at every size, so they take one row on a phone
    return (
        <Grid container spacing={{ xs: 1, sm: 2 }} sx={{ mb: 4 }}>
            {stats.map(({ label, value, Icon }) => (
                <Grid key={label} size={4}>
                    <Card sx={{ height: '100%' }}>
                        <CardContent sx={{ textAlign: 'center', px: { xs: 1, sm: 2 } }}>
                            <Icon color="primary" sx={{ fontSize: { xs: 26, sm: 36 } }} />
                            <Typography sx={{ mt: 1, typography: { xs: 'h5', sm: 'h4' } }}>
                                {value}
                            </Typography>
                            <Typography color="text.secondary" variant="body2">
                                {label}
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
            ))}
        </Grid>
    )
}
