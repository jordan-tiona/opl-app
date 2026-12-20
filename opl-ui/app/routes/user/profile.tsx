import {
    Alert,
    Box,
    Button,
    CircularProgress,
    Typography,
} from '@mui/material'
import { useMemo } from 'react'
import { useSearchParams } from 'react-router'

import {
    CompletedMatches,
    ProfileCard,
    RatingHistoryCard,
    StatsCards,
    UpcomingMatches,
} from '~/components/profile'
import { useAuth } from '~/lib/auth'
import { useBack } from '~/lib/back'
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

export const ProfilePage: React.FC = () => {
    const { user } = useAuth()
    const [searchParams] = useSearchParams()
    // Viewing as a player is opened from their page, so Exit goes back to it
    const exitViewAs = useBack(`/players/${Number(searchParams.get('player_id')) || ''}`)
    const impersonateId = user?.is_admin ? Number(searchParams.get('player_id')) || null : null
    const effectivePlayerId = impersonateId ?? user?.player_id ?? 0
    const { data: player, isLoading: playerLoading } = usePlayer(effectivePlayerId)
    const { data: players } = usePlayers()
    const { data: playerDivisions } = usePlayerDivisions(effectivePlayerId, true)
    const division = playerDivisions?.[0]
    const { data: matches, isLoading: matchesLoading } = useMatches({
        player_id: effectivePlayerId || undefined,
    })
    const { data: games } = useGames({ player_id: effectivePlayerId || undefined })
    const { data: payments } = usePlayerPayments(user?.player_id ?? 0)
    const { data: sessions } = useSessions()
    // Build rating history from games
    const ratingHistory = useMemo(() => {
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
            <Typography sx={{ mb: 3 }} variant="h4">
                {impersonateId ? `${player.first_name}'s Profile` : 'My Profile'}
            </Typography>

            <ProfileCard division={division} player={player} user={user!} />

            <RatingHistoryCard ratingHistory={ratingHistory} />

            <StatsCards
                currentRating={player.rating}
                gamesPlayed={player.games_played}
                matchesWon={completedMatches.filter((m) => m.winner_id === player.player_id).length}
            />

            <Typography sx={{ mb: 2 }} variant="h5">
                Upcoming Matches
            </Typography>
            <UpcomingMatches
                isLoading={matchesLoading}
                matches={upcomingMatches}
                payments={payments}
                player={player}
                players={players}
                sessions={sessions}
            />

            <Typography sx={{ mb: 2 }} variant="h5">
                Completed Matches
            </Typography>
            <CompletedMatches
                isLoading={matchesLoading}
                matches={completedMatches}
                player={player}
                players={players}
            />
        </Box>
    )
}

export default ProfilePage
