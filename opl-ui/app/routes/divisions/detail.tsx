import {
    Alert,
    Box,
    Button,
    Card,
    Chip,
    CircularProgress,
    Link,
    Stack,
    Typography,
} from '@mui/material'
import { useState } from 'react'
import { Link as RouterLink, useNavigate, useParams } from 'react-router'

import { DeleteConfirmDialog, detailGridSx, DetailHeader, PageTabs } from '~/components/common'
import {
    AddExistingPlayerDialog,
    type DivisionEdits,
    DivisionForm,
    DivisionMatches,
} from '~/components/divisions'
import { PersonAddIcon } from '~/components/icons'
import { AddPlayerDialog, PlayersTable } from '~/components/players'
import {
    backTo,
    divisionSession,
    formatSessionDates,
    type Player,
    useAuth,
    useSnackbar,
    useUrlTab,
} from '~/lib'
import {
    useDeleteDivision,
    useDivision,
    useDivisionPlayers,
    usePlayers,
    useRemovePlayerFromDivision,
    useSessions,
} from '~/lib/react-query'

const TABS = ['details', 'matches'] as const
const cardSx = { p: { xs: 2, md: 2.75 }, borderRadius: 5.5 } as const

export const DivisionDetailPage: React.FC = () => {
    const divisionId = Number(useParams().id)
    const navigate = useNavigate()
    const { user } = useAuth()
    const { showSnackbar } = useSnackbar()
    const { data: division, isLoading, error } = useDivision(divisionId)
    const { data: divisionPlayers } = useDivisionPlayers(divisionId)
    const { data: allPlayers } = usePlayers()
    const { data: allSessions } = useSessions()
    const deleteDivision = useDeleteDivision()
    const removePlayer = useRemovePlayerFromDivision()
    const [tab, setTab] = useUrlTab(TABS)
    const [edits, setEdits] = useState<DivisionEdits>({})
    const [open, setOpen] = useState<'add' | 'create' | 'delete' | null>(null)
    const [removing, setRemoving] = useState<Player | null>(null)

    if (isLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                <CircularProgress />
            </Box>
        )
    }

    if (error) {
        return <Alert severity="error">Failed to load division: {error.message}</Alert>
    }

    if (!division) {
        return <Alert severity="warning">Division not found</Alert>
    }

    // The ones being played first
    const sessions = allSessions
        ?.filter((s) => s.division_ids.includes(divisionId))
        .sort((a, b) => Number(b.active) - Number(a.active))
    const matchSession = divisionSession(sessions ?? [])
    const players = [...(divisionPlayers ?? [])].sort((a, b) => b.rating - a.rating)
    const playerIds = new Set(players.map((p) => p.player_id))
    const close = () => setOpen(null)

    const handleDelete = async () => {
        try {
            await deleteDivision.mutateAsync(divisionId)
            navigate('/divisions')
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to delete division', 'error')
            close()
        }
    }

    const handleRemovePlayer = async () => {
        try {
            await removePlayer.mutateAsync({ divisionId, playerId: removing!.player_id })
            showSnackbar('Player removed from division', 'success')
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to remove player', 'error')
        }

        setRemoving(null)
    }

    return (
        <Box sx={{ maxWidth: 1360 }}>
            <DetailHeader
                deleteLabel="Delete division"
                fallback="/divisions"
                subtitle={
                    matchSession
                        ? `${matchSession.active ? 'Playing' : 'Last played'} in ${matchSession.name}`
                        : 'Not in a session'
                }
                title={division.name}
                onDelete={user?.is_admin ? () => setOpen('delete') : undefined}
            />
            <PageTabs
                label={division.name}
                tabs={[
                    { value: 'details', label: 'Details' },
                    { value: 'matches', label: 'Matches' },
                ]}
                value={tab}
                onChange={setTab}
            />

            {tab === 'matches' ? (
                <DivisionMatches
                    divisionId={divisionId}
                    session={matchSession}
                    subtitle={matchSession?.name}
                />
            ) : (
                <Box sx={detailGridSx}>
                    <Stack spacing={2.5}>
                        <Card component="section" sx={cardSx}>
                            <Typography component="h2" sx={{ mb: 2 }} variant="h5">
                                Division Details
                            </Typography>
                            <DivisionForm
                                division={division}
                                edits={edits}
                                onEdit={(changes) => setEdits((prev) => ({ ...prev, ...changes }))}
                            />
                        </Card>
                        <Card component="section" sx={cardSx}>
                            <Typography component="h2" sx={{ mb: 1 }} variant="h5">
                                Sessions
                            </Typography>
                            {sessions?.length === 0 && (
                                <Typography color="text.secondary">No sessions yet.</Typography>
                            )}
                            {sessions?.map((s) => (
                                <Box
                                    key={s.session_id}
                                    sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: 1.5,
                                        py: 1,
                                    }}
                                >
                                    <div>
                                        <Link
                                            {...backTo(division.name)}
                                            component={RouterLink}
                                            fontWeight={600}
                                            to={`/sessions/${s.session_id}`}
                                        >
                                            {s.name}
                                        </Link>
                                        <Typography color="text.secondary" variant="body2">
                                            {formatSessionDates(s)}
                                        </Typography>
                                    </div>
                                    {s.active && <Chip color="success" label="Active" size="small" />}
                                </Box>
                            ))}
                        </Card>
                    </Stack>

                    <section>
                        <Box
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 2,
                                mb: 1.5,
                            }}
                        >
                            <Typography component="h2" variant="h5">
                                Players{divisionPlayers && ` (${players.length})`}
                            </Typography>
                            <Button
                                startIcon={<PersonAddIcon />}
                                sx={{ minHeight: 44 }}
                                variant="contained"
                                onClick={() => setOpen('add')}
                            >
                                Add Player
                            </Button>
                        </Box>
                        {!divisionPlayers ? (
                            <CircularProgress size={24} />
                        ) : players.length === 0 ? (
                            <Card sx={{ p: 3 }}>
                                <Typography color="text.secondary">
                                    No players in this division yet.
                                </Typography>
                            </Card>
                        ) : (
                            <PlayersTable
                                backLabel={division.name}
                                players={players}
                                onRemove={user?.is_admin ? setRemoving : undefined}
                            />
                        )}
                    </section>
                </Box>
            )}

            {open === 'add' && (
                <AddExistingPlayerDialog
                    availablePlayers={allPlayers?.filter((p) => !playerIds.has(p.player_id)) ?? []}
                    divisionId={divisionId}
                    onClose={close}
                    onCreateNewPlayer={() => setOpen('create')}
                />
            )}
            {open === 'create' && <AddPlayerDialog divisionId={divisionId} onClose={close} />}
            <DeleteConfirmDialog
                description="Its unplayed matches will be deleted too. Played matches stay in players' history."
                isPending={deleteDivision.isPending}
                open={open === 'delete'}
                title={`Delete ${division.name}?`}
                onClose={close}
                onConfirm={handleDelete}
            />
            {removing && (
                <DeleteConfirmDialog
                    open
                    confirmLabel="Remove"
                    description={`${removing.first_name} ${removing.last_name} will no longer be in ${division.name}.`}
                    isPending={removePlayer.isPending}
                    title="Remove Player?"
                    onClose={() => setRemoving(null)}
                    onConfirm={handleRemovePlayer}
                />
            )}
        </Box>
    )
}

export default DivisionDetailPage
