import {
    Card,
    IconButton,
    Link,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    Typography,
} from '@mui/material'
import { Link as RouterLink, useNavigate } from 'react-router'

import { srOnly } from '~/components/common'
import { DeleteIcon } from '~/components/icons'
import { backTo, formatPhone, type Player } from '~/lib'

const wideOnly = { display: { xs: 'none', md: 'table-cell' } } as const

interface PlayersTableProps {
    players: Player[]
    /** What the back button on a player's page says */
    backLabel: string
    /** Shows their email and phone number. On a phone, those take the place of their games. */
    showContact?: boolean
    /** What the button at the end of a row does, such as "Delete" */
    removeLabel?: string
    /** Hides that button on phones, where it's easy to hit by mistake */
    removeOnDesktopOnly?: boolean
    onRemove?: (player: Player) => void
}

/** Players in a table, each opening their page. */
export const PlayersTable: React.FC<PlayersTableProps> = ({
    players,
    backLabel,
    showContact = false,
    removeLabel = 'Remove',
    removeOnDesktopOnly = false,
    onRemove,
}) => {
    const navigate = useNavigate()
    const removeSx = removeOnDesktopOnly ? wideOnly : undefined

    return (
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
                        {showContact && (
                            <>
                                <TableCell sx={wideOnly}>Email</TableCell>
                                <TableCell sx={wideOnly}>Phone</TableCell>
                            </>
                        )}
                        <TableCell align="right">Rating</TableCell>
                        <TableCell align="right" sx={wideOnly}>
                            Games
                        </TableCell>
                        {onRemove && (
                            <TableCell sx={{ ...removeSx, width: 64 }}>
                                <span style={srOnly}>{removeLabel}</span>
                            </TableCell>
                        )}
                    </TableRow>
                </TableHead>
                <TableBody>
                    {players.map((player) => {
                        const name = `${player.first_name} ${player.last_name}`
                        const page = `/players/${player.player_id}`

                        return (
                            <TableRow
                                key={player.player_id}
                                sx={{
                                    cursor: 'pointer',
                                    '&:hover': { bgcolor: 'background.raised' },
                                }}
                                // The name is the link. This is so a tap next to it works too.
                                onClick={(e) => {
                                    if (!(e.target as Element).closest('a, button')) {
                                        navigate(page, backTo(backLabel))
                                    }
                                }}
                            >
                                <TableCell>
                                    <Link
                                        {...backTo(backLabel)}
                                        color="inherit"
                                        component={RouterLink}
                                        fontWeight={600}
                                        to={page}
                                        underline="hover"
                                    >
                                        {name}
                                    </Link>
                                    <Typography
                                        color="text.secondary"
                                        sx={{ display: { md: 'none' } }}
                                        variant="body2"
                                    >
                                        {showContact ? (
                                            <>
                                                {player.email}
                                                {player.email && player.phone && <br />}
                                                {formatPhone(player.phone)}
                                            </>
                                        ) : (
                                            `${player.games_played} games`
                                        )}
                                    </Typography>
                                </TableCell>
                                {showContact && (
                                    <>
                                        <TableCell sx={wideOnly}>{player.email}</TableCell>
                                        <TableCell sx={{ ...wideOnly, whiteSpace: 'nowrap' }}>
                                            {formatPhone(player.phone)}
                                        </TableCell>
                                    </>
                                )}
                                <TableCell align="right" sx={{ fontWeight: 700 }}>
                                    {player.rating}
                                </TableCell>
                                <TableCell align="right" sx={wideOnly}>
                                    {player.games_played}
                                </TableCell>
                                {onRemove && (
                                    <TableCell align="right" sx={removeSx}>
                                        <IconButton
                                            aria-label={`${removeLabel} ${name}`}
                                            color="error"
                                            sx={{ my: -1 }}
                                            onClick={() => onRemove(player)}
                                        >
                                            <DeleteIcon fontSize="small" />
                                        </IconButton>
                                    </TableCell>
                                )}
                            </TableRow>
                        )
                    })}
                </TableBody>
            </Table>
        </Card>
    )
}
