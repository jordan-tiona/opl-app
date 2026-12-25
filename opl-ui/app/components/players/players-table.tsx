import {
    Card,
    IconButton,
    Link,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
} from '@mui/material'
import { Link as RouterLink, useNavigate } from 'react-router'

import { srOnly, WideCell } from '~/components/common'
import { DeleteIcon } from '~/components/icons'
import { backTo, formatPhone, type Player } from '~/lib'

import { PhoneDetails, PlayerRow, Players } from './players-table.styles'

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
    const RemoveCell = removeOnDesktopOnly ? WideCell : TableCell

    return (
        <Card>
            <Players>
                <TableHead>
                    <TableRow>
                        <TableCell>Name</TableCell>
                        {showContact && (
                            <>
                                <WideCell>Email</WideCell>
                                <WideCell>Phone</WideCell>
                            </>
                        )}
                        <TableCell align="right">Rating</TableCell>
                        <WideCell align="right">
                            Games
                        </WideCell>
                        {onRemove && (
                            <RemoveCell sx={{ width: 64 }}>
                                <span style={srOnly}>{removeLabel}</span>
                            </RemoveCell>
                        )}
                    </TableRow>
                </TableHead>
                <TableBody>
                    {players.map((player) => {
                        const name = `${player.first_name} ${player.last_name}`
                        const page = `/players/${player.player_id}`

                        return (
                            <PlayerRow
                                key={player.player_id}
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
                                    <PhoneDetails>
                                        {showContact ? (
                                            <>
                                                {player.email}
                                                {player.email && player.phone && <br />}
                                                {formatPhone(player.phone)}
                                            </>
                                        ) : (
                                            `${player.games_played} games`
                                        )}
                                    </PhoneDetails>
                                </TableCell>
                                {showContact && (
                                    <>
                                        <WideCell>{player.email}</WideCell>
                                        <WideCell sx={{ whiteSpace: 'nowrap' }}>
                                            {formatPhone(player.phone)}
                                        </WideCell>
                                    </>
                                )}
                                <TableCell align="right" sx={{ fontWeight: 700 }}>
                                    {player.rating}
                                </TableCell>
                                <WideCell align="right">
                                    {player.games_played}
                                </WideCell>
                                {onRemove && (
                                    <RemoveCell align="right">
                                        <IconButton
                                            aria-label={`${removeLabel} ${name}`}
                                            color="error"
                                            sx={{ my: -1 }}
                                            onClick={() => onRemove(player)}
                                        >
                                            <DeleteIcon fontSize="small" />
                                        </IconButton>
                                    </RemoveCell>
                                )}
                            </PlayerRow>
                        )
                    })}
                </TableBody>
            </Players>
        </Card>
    )
}
