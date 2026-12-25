import { Alert, Box, Button, Card, CircularProgress, Typography } from '@mui/material'
import { useMemo, useState } from 'react'
import { Link as RouterLink, useNavigate, useParams } from 'react-router'

import { BackButton, DeleteConfirmDialog } from '~/components/common'
import { DeleteIcon, EditIcon, SendIcon, ViewIcon } from '~/components/icons'
import { MatchList } from '~/components/matches'
import { PlayerDetails, PlayerForm, PlayerRecordCard } from '~/components/players'
import { useAuth, useSnackbar } from '~/lib'
import {
    useAllPlayers,
    useDeleteMatch,
    useDeletePlayer,
    useMarkIncompletedMatch,
    useMatches,
    usePlayer,
    usePlayerDivisions,
    useSessions,
    useWelcomePlayer,
} from '~/lib/react-query'

export const PlayerDetailPage: React.FC = () => {
    const playerId = Number(useParams().id)
    const navigate = useNavigate()
    const { user } = useAuth()
    const { showSnackbar } = useSnackbar()
    const { data: player, isLoading, error } = usePlayer(playerId)
    const { data: divisions } = usePlayerDivisions(playerId)
    const { data: matches } = useMatches({ player_id: playerId })
    const { data: sessions } = useSessions({ include_deleted: true })
    const { data: allPlayers } = useAllPlayers()
    const deletePlayer = useDeletePlayer()
    const deleteMatch = useDeleteMatch()
    const welcomePlayer = useWelcomePlayer()
    const markIncompleted = useMarkIncompletedMatch()
    const [isEditing, setIsEditing] = useState(false)
    const [deleteOpen, setDeleteOpen] = useState(false)
    const [deleteMatchId, setDeleteMatchId] = useState<number | null>(null)

    // What's still to play, then what's done
    const sortedMatches = useMemo(
        () =>
            [...(matches ?? [])].sort(
                (a, b) =>
                    Number(a.completed) - Number(b.completed) ||
                    new Date(a.scheduled_date).getTime() - new Date(b.scheduled_date).getTime(),
            ),
        [matches],
    )

    if (isLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                <CircularProgress />
            </Box>
        )
    }

    if (error) {
        return <Alert severity="error">Failed to load player: {error.message}</Alert>
    }

    if (!player) {
        return <Alert severity="warning">Player not found</Alert>
    }

    const name = `${player.first_name} ${player.last_name}`

    const handleDelete = async () => {
        try {
            await deletePlayer.mutateAsync(playerId)
            navigate('/players')
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to delete the player', 'error')
            setDeleteOpen(false)
        }
    }

    const handleWelcome = async () => {
        try {
            await welcomePlayer.mutateAsync(playerId)
            showSnackbar('Welcome email sent', 'success')
        } catch (err) {
            showSnackbar(
                `The welcome email wasn't sent: ${err instanceof Error ? err.message : 'unknown error'}`,
                'error',
            )
        }
    }

    const handleDeleteMatch = async () => {
        try {
            await deleteMatch.mutateAsync(deleteMatchId!)
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to delete the match', 'error')
        }

        setDeleteMatchId(null)
    }

    return (
        <Box sx={{ maxWidth: 1360 }}>
            <BackButton fallback="/players" />
            <Box
                sx={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 2,
                    mb: 2.5,
                }}
            >
                <div>
                    <Typography component="h1" variant="h4">
                        {name}
                    </Typography>
                    <Typography color="text.secondary">
                        Rating {player.rating} · {player.games_played} games played
                    </Typography>
                </div>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, '& > *': { minHeight: 44 } }}>
                    <Button
                        component={RouterLink}
                        startIcon={<ViewIcon />}
                        to={`/profile?player_id=${playerId}`}
                        variant="outlined"
                    >
                        View as Player
                    </Button>
                    {!isEditing && (
                        <Button
                            aria-label="Edit player"
                            startIcon={<EditIcon />}
                            variant="outlined"
                            onClick={() => setIsEditing(true)}
                        >
                            Edit
                        </Button>
                    )}
                    {user?.is_admin && (
                        <Button
                            aria-label="Delete player"
                            color="error"
                            startIcon={<DeleteIcon />}
                            variant="outlined"
                            onClick={() => setDeleteOpen(true)}
                        >
                            Delete
                        </Button>
                    )}
                </Box>
            </Box>

            <Box
                sx={{
                    display: 'grid',
                    alignItems: 'start',
                    gap: 2.5,
                    gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' },
                    mb: 3.5,
                }}
            >
                <Card component="section" sx={{ p: { xs: 2, md: 2.75 }, borderRadius: 5.5 }}>
                    <Typography component="h2" sx={{ mb: 2 }} variant="h5">
                        {isEditing ? 'Edit Player' : 'Contact'}
                    </Typography>
                    {isEditing ? (
                        <PlayerForm
                            divisions={divisions ?? []}
                            player={player}
                            onDone={() => setIsEditing(false)}
                        />
                    ) : (
                        <>
                            <PlayerDetails divisions={divisions ?? []} player={player} />
                            {user?.is_admin && player.email && (
                                <Button
                                    // Sending it twice by accident would look odd
                                    disabled={welcomePlayer.isPending || welcomePlayer.isSuccess}
                                    startIcon={<SendIcon />}
                                    sx={{ mt: 2, minHeight: 44 }}
                                    variant="outlined"
                                    onClick={handleWelcome}
                                >
                                    {welcomePlayer.isPending
                                        ? 'Sending...'
                                        : welcomePlayer.isSuccess
                                          ? 'Welcome Email Sent'
                                          : 'Send Welcome Email'}
                                </Button>
                            )}
                        </>
                    )}
                </Card>
                {user?.is_admin && <PlayerRecordCard playerId={playerId} />}
            </Box>

            <Typography component="h2" sx={{ mb: 1.5 }} variant="h5">
                Matches
            </Typography>
            {!matches || !allPlayers ? (
                <CircularProgress size={24} />
            ) : sortedMatches.length === 0 ? (
                <Typography color="text.secondary">No matches yet.</Typography>
            ) : (
                    <MatchList
                        focusPlayerId={playerId}
                        getSessionName={(match) =>
                            sessions?.find((s) => s.session_id === match.session_id)?.name
                        }
                        matches={sortedMatches}
                        players={allPlayers}
                        onDelete={user?.is_admin ? setDeleteMatchId : undefined}
                        onMarkIncompleted={
                            user?.is_admin ? (id) => markIncompleted.mutate(id) : undefined
                        }
                    />
            )}

            <DeleteConfirmDialog
                description={`${name}'s match history is kept, and their remaining matches become byes for their opponents. This can't be undone.`}
                isPending={deletePlayer.isPending}
                open={deleteOpen}
                title={`Delete ${name}?`}
                onClose={() => setDeleteOpen(false)}
                onConfirm={handleDelete}
            />
            <DeleteConfirmDialog
                description="Are you sure you want to delete this match?"
                isPending={deleteMatch.isPending}
                open={deleteMatchId !== null}
                title="Delete Match?"
                onClose={() => setDeleteMatchId(null)}
                onConfirm={handleDeleteMatch}
            />
        </Box>
    )
}

export default PlayerDetailPage
