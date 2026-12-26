import {
    Alert,
    Box,
    Button,
    Card,
    CircularProgress,
    InputAdornment,
    MenuItem,
    TextField,
    Typography,
} from '@mui/material'
import { useState } from 'react'

import { DeleteConfirmDialog, PageHeader, PageTabs, WidePage } from '~/components/common'
import { AddIcon, SearchIcon } from '~/components/icons'
import { AddPlayerDialog, PlayersTable } from '~/components/players'
import { BuyInList } from '~/components/sessions'
import { type Player, useAuth, useSnackbar, useUrlTab } from '~/lib'
import { useDeletePlayer, useDivisionPlayers, useDivisions, usePlayers } from '~/lib/react-query'

import { Filters } from './list.styles'

const TABS = ['all', 'buy-ins'] as const

const nameOf = (player: Player) => `${player.first_name} ${player.last_name}`

export const PlayersPage: React.FC = () => {
    const { user } = useAuth()
    const { showSnackbar } = useSnackbar()
    const { data: players, error } = usePlayers()
    const { data: divisions } = useDivisions()
    const deletePlayer = useDeletePlayer()
    const [tab, setTab] = useUrlTab(TABS)
    const [search, setSearch] = useState('')
    const [divisionId, setDivisionId] = useState<number | null>(null)
    const [adding, setAdding] = useState(false)
    const [deleting, setDeleting] = useState<Player | null>(null)
    const { data: divisionPlayers } = useDivisionPlayers(divisionId ?? 0)

    const shown = players
        ?.filter(
            (player) =>
                nameOf(player).toLowerCase().includes(search.trim().toLowerCase()) &&
                (divisionId === null ||
                    !divisionPlayers ||
                    divisionPlayers.some((p) => p.player_id === player.player_id)),
        )
        .sort((a, b) => a.last_name.localeCompare(b.last_name))

    const handleDelete = async () => {
        try {
            await deletePlayer.mutateAsync(deleting!.player_id)
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to delete the player', 'error')
        }

        setDeleting(null)
    }

    if (error) {
        return <Alert severity="error">Failed to load players: {error.message}</Alert>
    }

    const everyone = (
        <>
            <Filters>
                <TextField
                    label="Search players"
                    slotProps={{
                        input: {
                            startAdornment: (
                                <InputAdornment position="start">
                                    <SearchIcon />
                                </InputAdornment>
                            ),
                        },
                        inputLabel: { shrink: true },
                    }}
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
                <TextField
                    select
                    label="Division"
                    slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
                    value={divisionId ?? ''}
                    onChange={(e) => setDivisionId(Number(e.target.value) || null)}
                >
                    <MenuItem value="">All</MenuItem>
                    {divisions?.map((d) => (
                        <MenuItem key={d.division_id} value={d.division_id}>
                            {d.name}
                        </MenuItem>
                    ))}
                </TextField>
            </Filters>

            {!shown ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                    <CircularProgress />
                </Box>
            ) : shown.length === 0 ? (
                <Card sx={{ p: 3 }}>
                    <Typography color="text.secondary">No players found.</Typography>
                </Card>
            ) : (
                <PlayersTable
                    removeOnDesktopOnly
                    showContact
                    backLabel="Players"
                    players={shown}
                    removeLabel="Delete"
                    onRemove={user?.is_admin ? setDeleting : undefined}
                />
            )}
        </>
    )

    return (
        <WidePage>
            <PageHeader>
                <Typography component="h1" variant="h4">
                    Players
                </Typography>
                <Button
                    startIcon={<AddIcon />}
                    sx={{ minHeight: 44 }}
                    variant="contained"
                    onClick={() => setAdding(true)}
                >
                    Add Player
                </Button>
            </PageHeader>

            <PageTabs
                label="Players"
                tabs={[
                    { value: 'all', label: 'All Players' },
                    { value: 'buy-ins', label: 'Buy-Ins' },
                ]}
                value={tab}
                onChange={setTab}
            />

            {tab === 'buy-ins' ? <BuyInList sessionId={null} /> : everyone}

            {adding && <AddPlayerDialog onClose={() => setAdding(false)} />}

            {deleting && (
                <DeleteConfirmDialog
                    open
                    description={`${nameOf(deleting)}'s match history is kept, and their remaining matches become byes for their opponents. This can't be undone.`}
                    isPending={deletePlayer.isPending}
                    title={`Delete ${nameOf(deleting)}?`}
                    onClose={() => setDeleting(null)}
                    onConfirm={handleDelete}
                />
            )}
        </WidePage>
    )
}

export default PlayersPage
