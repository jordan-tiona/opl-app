import {
    Alert,
    Box,
    Button,
    Card,
    CircularProgress,
    IconButton,
    InputAdornment,
    Link,
    MenuItem,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    TextField,
    Typography,
} from '@mui/material'
import { useState } from 'react'
import { Link as RouterLink, useNavigate } from 'react-router'

import { DeleteConfirmDialog, srOnly } from '~/components/common'
import { AddIcon, DeleteIcon, SearchIcon } from '~/components/icons'
import { AddPlayerDialog } from '~/components/players'
import { backTo, type Player, useAuth, useSnackbar } from '~/lib'
import { useDeletePlayer, useDivisionPlayers, useDivisions, usePlayers } from '~/lib/react-query'

/** On a phone, these are under the player's name instead */
const wideOnly = { display: { xs: 'none', md: 'table-cell' } } as const

const nameOf = (player: Player) => `${player.first_name} ${player.last_name}`

export const PlayersPage: React.FC = () => {
    const navigate = useNavigate()
    const { user } = useAuth()
    const { showSnackbar } = useSnackbar()
    const { data: players, error } = usePlayers()
    const { data: divisions } = useDivisions()
    const deletePlayer = useDeletePlayer()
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

    return (
        <Box sx={{ maxWidth: 1360 }}>
            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 2,
                    mb: 2.5,
                }}
            >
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
            </Box>

            <Box
                sx={{
                    display: 'grid',
                    gap: 1.5,
                    gridTemplateColumns: { xs: '1fr', sm: '1fr 220px' },
                    mb: 2.5,
                }}
            >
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
            </Box>

            {!shown ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                    <CircularProgress />
                </Box>
            ) : shown.length === 0 ? (
                <Card sx={{ p: 3 }}>
                    <Typography color="text.secondary">No players found.</Typography>
                </Card>
            ) : (
                <Card>
                    <Table
                        sx={{
                            '& td': { py: 1.25, fontSize: '1rem', overflowWrap: 'anywhere' },
                            '& tr:last-child td': { borderBottom: 0 },
                        }}
                    >
                        <TableHead>
                            <TableRow>
                                <TableCell>Name</TableCell>
                                <TableCell sx={wideOnly}>Email</TableCell>
                                <TableCell sx={wideOnly}>Phone</TableCell>
                                <TableCell align="right">Rating</TableCell>
                                <TableCell align="right" sx={wideOnly}>
                                    Games
                                </TableCell>
                                {user?.is_admin && (
                                    <TableCell sx={{ ...wideOnly, width: 64 }}>
                                        <span style={srOnly}>Delete</span>
                                    </TableCell>
                                )}
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {shown.map((player) => (
                                <TableRow
                                    key={player.player_id}
                                    sx={{
                                        cursor: 'pointer',
                                        '&:hover': { bgcolor: 'background.raised' },
                                    }}
                                    // The name is the link. This is so a tap next to it works too.
                                    onClick={(e) => {
                                        if (!(e.target as Element).closest('a, button')) {
                                            navigate(
                                                `/players/${player.player_id}`,
                                                backTo('Players'),
                                            )
                                        }
                                    }}
                                >
                                    <TableCell>
                                        <Link
                                            {...backTo('Players')}
                                            color="inherit"
                                            component={RouterLink}
                                            fontWeight={600}
                                            to={`/players/${player.player_id}`}
                                            underline="hover"
                                        >
                                            {nameOf(player)}
                                        </Link>
                                        <Typography
                                            color="text.secondary"
                                            sx={{ display: { md: 'none' } }}
                                            variant="body2"
                                        >
                                            {player.email}
                                            {player.email && player.phone && <br />}
                                            {player.phone}
                                        </Typography>
                                    </TableCell>
                                    <TableCell sx={wideOnly}>{player.email}</TableCell>
                                    <TableCell sx={{ ...wideOnly, whiteSpace: 'nowrap' }}>
                                        {player.phone}
                                    </TableCell>
                                    <TableCell align="right" sx={{ fontWeight: 700 }}>
                                        {player.rating}
                                    </TableCell>
                                    <TableCell align="right" sx={wideOnly}>
                                        {player.games_played}
                                    </TableCell>
                                    {user?.is_admin && (
                                        <TableCell align="right" sx={wideOnly}>
                                            <IconButton
                                                aria-label={`Delete ${nameOf(player)}`}
                                                color="error"
                                                sx={{ my: -1 }}
                                                onClick={() => setDeleting(player)}
                                            >
                                                <DeleteIcon fontSize="small" />
                                            </IconButton>
                                        </TableCell>
                                    )}
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </Card>
            )}

            <AddPlayerDialog open={adding} onClose={() => setAdding(false)} />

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
        </Box>
    )
}

export default PlayersPage
