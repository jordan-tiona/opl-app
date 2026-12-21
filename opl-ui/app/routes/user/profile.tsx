import {
    Alert,
    Box,
    Button,
    CircularProgress,
    Link,
    Tab,
    Tabs,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material'
import { useMemo } from 'react'
import { Link as RouterLink, useSearchParams } from 'react-router'

import {
    CompletedMatches,
    ProfileCard,
    RatingHistoryCard,
    StatsCards,
    UpcomingMatches,
} from '~/components/profile'
import { useAuth } from '~/lib/auth'
import { useBack } from '~/lib/back'
import { useHelpHint } from '~/lib/help-hint'
import {
    usePlayer,
    usePlayerDivisions,
    usePlayers,
    useMatches,
    useGames,
    usePlayerPayments,
    useSessions,
} from '~/lib/react-query'
import type { Match } from '~/lib/types'
import { getMatchWeek, isAwaitingDues } from '~/lib/utils'
import { lightBlue } from '~/theme'

const TABS = ['overview', 'upcoming', 'completed'] as const

type ProfileTab = (typeof TABS)[number]

export const ProfilePage: React.FC = () => {
    const { user } = useAuth()
    const [searchParams, setSearchParams] = useSearchParams()
    const theme = useTheme()
    const isMobile = useMediaQuery(theme.breakpoints.down('md'))
    // On a phone the page is split into tabs, kept in the URL so coming back keeps your place
    const tab = TABS.find((t) => t === searchParams.get('tab')) ?? 'overview'
    const setTab = (next: ProfileTab) =>
        setSearchParams(
            (prev) => {
                const params = new URLSearchParams(prev)

                if (next === 'overview') {
                    params.delete('tab')
                } else {
                    params.set('tab', next)
                }

                return params
            },
            { replace: true },
        )
    // Viewing as a player is opened from their page, so Exit goes back to it
    const exitViewAs = useBack(`/players/${Number(searchParams.get('player_id')) || ''}`)
    const impersonateId = user?.is_admin ? Number(searchParams.get('player_id')) || null : null
    const effectivePlayerId = impersonateId ?? user?.player_id ?? 0
    const helpHint = useHelpHint()
    const { data: player, isLoading: playerLoading } = usePlayer(effectivePlayerId)
    const { data: players } = usePlayers()
    const { data: playerDivisions } = usePlayerDivisions(effectivePlayerId, true)
    const division = playerDivisions?.[0]
    const { data: matches, isLoading: matchesLoading } = useMatches({
        player_id: effectivePlayerId || undefined,
    })
    const { data: games } = useGames({ player_id: effectivePlayerId || undefined })
    const { data: payments } = usePlayerPayments(effectivePlayerId)
    const { data: sessions } = useSessions()
    // Build rating history from games
    const ratingHistoryData = useMemo(() => {
        if (!games || !player) {
            return []
        }

        const history: { gameNumber: number; rating: number }[] = []

        // Process games in chronological order (oldest first)
        const sortedGames = [...games].sort(
            (a, b) => new Date(a.played_date).getTime() - new Date(b.played_date).getTime(),
        )

        sortedGames.forEach((game, index) => {
            const isWinner = game.winner_id === player.player_id
            const ratingBefore = isWinner ? game.winner_rating : game.loser_rating
            const ratingChange = isWinner ? game.winner_rating_change : game.loser_rating_change
            const ratingAfter = ratingBefore + ratingChange

            history.push({
                gameNumber: index + 1,
                rating: ratingAfter,
            })
        })

        return history
    }, [games, player])

    // A match stays in the upcoming list, with its score and pay buttons, until its
    // week ends, and for as long as it is waiting for dues.
    const now = new Date()
    const isOver = (m: Match) =>
        m.completed || (!isAwaitingDues(m) && now > getMatchWeek(m.scheduled_date)[1])

    const upcomingMatches =
        matches
            ?.filter((m) => !isOver(m))
            .sort(
                (a, b) =>
                    new Date(a.scheduled_date).getTime() - new Date(b.scheduled_date).getTime(),
            ) ?? []

    const completedMatches =
        matches
            ?.filter(isOver)
            .sort(
                (a, b) =>
                    new Date(b.scheduled_date).getTime() - new Date(a.scheduled_date).getTime(),
            ) ?? []

    // The overview shows what needs doing now: every match whose week has started and
    // is still open, then the next one coming up.
    const weekStarted = (m: Match) => now >= getMatchWeek(m.scheduled_date)[0]
    const nextUp = upcomingMatches.find((m) => !weekStarted(m))
    const currentMatches = [
        ...upcomingMatches.filter(weekStarted),
        ...(nextUp ? [nextUp] : []),
    ]

    if (!effectivePlayerId) {
        return (
            <Box sx={{ textAlign: 'center', py: 8 }}>
                <Typography color="text.secondary" variant="h5">
                    No player profile linked to your account.
                </Typography>
                <Typography color="text.secondary" sx={{ mt: 1 }} variant="body1">
                    Contact the league administrator to link your account to a player.
                </Typography>
            </Box>
        )
    }

    if (playerLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
                <CircularProgress />
            </Box>
        )
    }

    if (!player) {
        return (
            <Typography color="text.secondary" sx={{ textAlign: 'center', py: 8 }} variant="h5">
                Player not found.
            </Typography>
        )
    }

    const profileCard = <ProfileCard division={division} player={player} user={user!} />
    const ratingHistory = <RatingHistoryCard ratingHistory={ratingHistoryData} />
    const statsCards = (
        <StatsCards
            currentRating={player.rating}
            gamesPlayed={player.games_played}
            matchesWon={completedMatches.filter((m) => m.winner_id === player.player_id).length}
        />
    )
    const upcomingList = (list: Match[]) => (
        <UpcomingMatches
            isLoading={matchesLoading}
            matches={list}
            payments={payments}
            player={player}
            players={players}
            sessions={sessions}
        />
    )
    const completedList = (
        <CompletedMatches
            isLoading={matchesLoading}
            matches={completedMatches}
            payments={payments}
            player={player}
            players={players}
        />
    )

    return (
        <Box>
            {impersonateId && (
                <Alert
                    action={
                        <Button color="inherit" size="small" onClick={exitViewAs.go}>
                            Exit
                        </Button>
                    }
                    severity="info"
                    sx={{ mb: 2 }}
                >
                    Viewing as {player.first_name} {player.last_name}
                </Alert>
            )}
            <Typography sx={{ mb: isMobile ? 2 : 3 }} variant="h4">
                {impersonateId ? `${player.first_name}'s Profile` : 'My Profile'}
            </Typography>

            {helpHint.show && !user?.is_admin && (
                <Alert severity="info" sx={{ mb: 3 }} onClose={helpHint.dismiss}>
                    New to the app?{' '}
                    <Link color="inherit" component={RouterLink} fontWeight={600} to="/help">
                        Here's how it works
                    </Link>
                    : scheduling, scores, dues and more.
                </Alert>
            )}

            {isMobile ? (
                <>
                    <Tabs
                        sx={{
                            mb: 3,
                            borderBottom: 1,
                            borderColor: 'divider',
                            '& .Mui-selected': { color: `${lightBlue} !important` },
                            '& .MuiTabs-indicator': { backgroundColor: lightBlue },
                        }}
                        value={tab}
                        variant="fullWidth"
                        onChange={(_, next: ProfileTab) => setTab(next)}
                    >
                        <Tab label="Overview" value="overview" />
                        <Tab label="Upcoming" value="upcoming" />
                        <Tab label="Completed" value="completed" />
                    </Tabs>

                    {tab === 'overview' && (
                        <>
                            {profileCard}
                            <Typography sx={{ mb: 2 }} variant="h5">
                                Upcoming
                            </Typography>
                            {upcomingList(currentMatches)}
                            {upcomingMatches.length > currentMatches.length && (
                                <Button
                                    fullWidth
                                    sx={{ mt: -1, mb: 4 }}
                                    variant="outlined"
                                    onClick={() => setTab('upcoming')}
                                >
                                    See all {upcomingMatches.length} upcoming matches
                                </Button>
                            )}
                            {statsCards}
                            {ratingHistory}
                        </>
                    )}
                    {tab === 'upcoming' && upcomingList(upcomingMatches)}
                    {tab === 'completed' && completedList}
                </>
            ) : (
                <>
                    {profileCard}
                    {ratingHistory}
                    {statsCards}

                    <Typography sx={{ mb: 2 }} variant="h5">
                        Upcoming Matches
                    </Typography>
                    {upcomingList(upcomingMatches)}

                    <Typography sx={{ mb: 2 }} variant="h5">
                        Completed Matches
                    </Typography>
                    {completedList}
                </>
            )}
        </Box>
    )
}

export default ProfilePage
