import { Box, Card, Typography, useMediaQuery, useTheme } from '@mui/material'
import { LineChart } from '@mui/x-charts/LineChart'

interface RatingHistoryCardProps {
    ratingHistory: { gameNumber: number; rating: number }[]
}

export const RatingHistoryCard: React.FC<RatingHistoryCardProps> = ({ ratingHistory }) => {
    const theme = useTheme()
    const isMobile = useMediaQuery(theme.breakpoints.down('md'))

    return (
        <Card
            component="section"
            sx={{ px: { xs: 1, md: 2.75 }, py: { xs: 2, md: 2.75 }, borderRadius: 5.5 }}
        >
            <Typography component="h2" sx={{ mb: 2, px: { xs: 1, md: 0 } }} variant="h5">
                Rating History
            </Typography>
            {ratingHistory.length > 0 ? (
                <LineChart
                    dataset={ratingHistory}
                    height={250}
                    margin={
                        isMobile
                            ? { top: 5, right: 5, bottom: 15, left: 0 }
                            : { top: 10, right: 10, bottom: 20, left: 0 }
                    }
                    series={[
                        {
                            dataKey: 'rating',
                            label: 'Rating',
                            color: theme.palette.primary.main,
                            showMark: false,
                            curve: 'linear',
                        },
                    ]}
                    sx={{ '& svg:focus-visible': { outline: '3px solid', outlineOffset: 2 } }}
                    xAxis={[
                        {
                            dataKey: 'gameNumber',
                            disableTicks: true,
                            valueFormatter: () => '',
                        },
                    ]}
                />
            ) : (
                <Box sx={{ py: 4, textAlign: 'center' }}>
                    <Typography color="text.secondary">
                        No rating history yet. Play some games!
                    </Typography>
                </Box>
            )}
        </Card>
    )
}
