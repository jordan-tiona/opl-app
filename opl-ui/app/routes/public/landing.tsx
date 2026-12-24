import {
    CalendarMonth as CalendarIcon,
    EmojiEvents as TrophyIcon,
    Leaderboard as LeaderboardIcon,
} from '@mui/icons-material'
import { Box, Button, Card, CardContent, Container, Grid, Typography } from '@mui/material'
import { useNavigate } from 'react-router'

import { useAuth } from '~/lib'

const features = [
    {
        icon: <LeaderboardIcon sx={{ color: 'primary.main', fontSize: 48 }} />,
        title: 'Fair Matches',
        description:
            "Your rating moves with every game you play. The difference between two players' ratings sets the weight, so both have a real chance to win.",
    },
    {
        icon: <CalendarIcon sx={{ color: 'primary.main', fontSize: 48 }} />,
        title: 'Play When It Suits You',
        description:
            "There's no set league night. Message your opponent in the app and agree on a time and place, any day that week.",
    },
    {
        icon: <TrophyIcon sx={{ color: 'primary.main', fontSize: 48 }} />,
        title: 'End of Session Tournament',
        description:
            'The top players in each division are invited to a double-elimination tournament with thousands of dollars in the prize pool.',
    },
]

export const LandingPage: React.FC = () => {
    const navigate = useNavigate()
    const { user } = useAuth()
    const heroLink = !user
        ? { label: 'About the League', path: '/about' }
        : user.is_admin
          ? { label: 'Go to Dashboard', path: '/dashboard' }
          : { label: 'Go to My Profile', path: '/profile' }

    return (
        <Box>
            <Box
                sx={{
                    bgcolor: 'background.nav',
                    borderBottom: 1,
                    borderColor: 'divider',
                    textAlign: 'center',
                }}
            >
                <Box
                    sx={{
                        minHeight: { xs: 320, md: 440 },
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        px: 2,
                    }}
                >
                    <Typography
                        component="h1"
                        sx={{ fontSize: { xs: '2.25rem', sm: '2.75rem', md: '4rem' } }}
                        variant="h2"
                    >
                        Colorado Springs One Pocket League
                    </Typography>
                    <Typography
                        sx={{ mt: 1.5, fontSize: { xs: '1rem', md: '1.375rem' } }}
                    >
                        Weekly one-pocket, with every match weighted to be fair
                    </Typography>
                    <Button
                        size="large"
                        sx={{ mt: 3 }}
                        variant="contained"
                        onClick={() => navigate(heroLink.path)}
                    >
                        {heroLink.label}
                    </Button>
                </Box>
            </Box>

            <Container maxWidth="lg" sx={{ py: { xs: 6, md: 10 } }}>
                <Typography
                    gutterBottom
                    component="h2"
                    sx={{ fontSize: { xs: '1.5rem', md: '2rem' } }}
                    textAlign="center"
                    variant="h3"
                >
                    How It Works
                </Typography>
                <Typography
                    color="text.secondary"
                    sx={{ mb: 6, maxWidth: 600, mx: 'auto' }}
                    textAlign="center"
                    variant="body1"
                >
                    You play one match a week, a race to three games, against someone in your
                    division, all session long.
                </Typography>

                <Grid container spacing={4}>
                    {features.map((feature) => (
                        <Grid key={feature.title} size={{ xs: 12, md: 4 }}>
                            <Card sx={{ height: '100%', textAlign: 'center' }}>
                                <CardContent sx={{ p: 4 }}>
                                    {feature.icon}
                                    <Typography sx={{ mt: 2, mb: 1 }} variant="h5">
                                        {feature.title}
                                    </Typography>
                                    <Typography color="text.secondary" variant="body1">
                                        {feature.description}
                                    </Typography>
                                </CardContent>
                            </Card>
                        </Grid>
                    ))}
                </Grid>
            </Container>
        </Box>
    )
}

export default LandingPage
