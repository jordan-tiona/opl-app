import {
    Box,
    Card,
    Chip,
    Link,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    Typography,
} from '@mui/material'
import { Link as RouterLink } from 'react-router'

import { srOnly } from '~/components/common'
import { backTo, useAuth } from '~/lib'
import { useSessionForfeits } from '~/lib/react-query'
import { medalColors } from '~/theme'

export interface StandingsRow {
    player_id: number
    first_name: string
    last_name: string
    /** Left out of past sessions, where today's rating would be misleading */
    rating?: number
    games_played?: number
    stats: { wins: number; losses: number; points: number; byes: number }
}

/** On a phone, these are under the player's name instead */
const wideOnly = { display: { xs: 'none', md: 'table-cell' } } as const

/** e.g. "5–3", or "5–3, 1 bye" */
const formatRecord = ({ wins, losses, byes }: StandingsRow['stats']): string =>
    `${wins}–${losses}${byes ? `, ${byes} ${byes === 1 ? 'bye' : 'byes'}` : ''}`

const Rank: React.FC<{ rank: number }> = ({ rank }) => (
    <Box
        component="span"
        sx={{
            display: 'inline-grid',
            placeItems: 'center',
            width: 30,
            height: 30,
            borderRadius: '50%',
            fontWeight: 700,
            // Only the first three have one
            ...(medalColors[rank - 1] ?? { color: 'text.secondary' }),
        }}
    >
        {rank}
    </Box>
)

/** A division's standings, in the order given. The signed-in player's own row is marked. */
export const StandingsTable: React.FC<{
    players: StandingsRow[]
    /**
     * Makes the names open the player's page, which only admins can see. It's what the back button
     * there says.
     */
    backLabel?: string
    sessionId: number
}> = ({ players, backLabel, sessionId }) => {
    const { user } = useAuth()
    const { data: forfeits } = useSessionForfeits(sessionId)
    const forfeited = new Set(forfeits?.map((f) => f.player_id))
    const showRating = players.some((p) => p.rating !== undefined)

    return (
        <Card>
            <Table
                sx={{
                    '& th, & td': { px: { xs: 1, md: 1.5 }, fontVariantNumeric: 'tabular-nums' },
                    '& td': { py: 1.25, fontSize: '1rem' },
                    '& th:first-of-type, & td:first-of-type': { pl: 1.75, pr: 0.5, width: 52 },
                    '& th:last-child, & td:last-child': { pr: { xs: 1.75, md: 2.25 } },
                    '& tr:last-child td': { borderBottom: 0 },
                }}
            >
                <TableHead>
                    <TableRow>
                        <TableCell>
                            <span style={srOnly}>Rank</span>
                        </TableCell>
                        <TableCell>Player</TableCell>
                        <TableCell align="right" sx={wideOnly}>
                            Record
                        </TableCell>
                        {showRating && (
                            <>
                                <TableCell align="right" sx={wideOnly}>
                                    Rating
                                </TableCell>
                                <TableCell align="right" sx={wideOnly}>
                                    Games
                                </TableCell>
                            </>
                        )}
                        <TableCell align="right">Points</TableCell>
                    </TableRow>
                </TableHead>
                <TableBody>
                    {players.map((player, index) => {
                        const name = `${player.first_name} ${player.last_name}`
                        const isYou = player.player_id === user?.player_id

                        return (
                            <TableRow
                                key={player.player_id}
                                sx={{
                                    bgcolor: isYou ? 'background.raised' : undefined,
                                    '& td:first-of-type': {
                                        boxShadow: (t) =>
                                            isYou
                                                ? `inset 5px 0 ${t.palette.primary.main}`
                                                : undefined,
                                    },
                                }}
                            >
                                <TableCell>
                                    <Rank rank={index + 1} />
                                </TableCell>
                                <TableCell sx={{ position: 'relative' }}>
                                    <Box
                                        sx={{
                                            display: 'flex',
                                            flexWrap: 'wrap',
                                            alignItems: 'center',
                                            columnGap: 1,
                                            fontWeight: 600,
                                            overflowWrap: 'anywhere',
                                        }}
                                    >
                                        {backLabel ? (
                                            <Link
                                                color="inherit"
                                                component={RouterLink}
                                                {...backTo(backLabel)}
                                                sx={{
                                                    // Tapping anywhere next to it works too
                                                    '&::after': {
                                                        content: '""',
                                                        position: 'absolute',
                                                        inset: 0,
                                                    },
                                                }}
                                                to={`/players/${player.player_id}`}
                                                underline="hover"
                                            >
                                                {name}
                                            </Link>
                                        ) : (
                                            name
                                        )}
                                        {isYou && (
                                            <Typography
                                                color="primary"
                                                component="span"
                                                fontWeight={700}
                                                variant="body2"
                                            >
                                                You
                                            </Typography>
                                        )}
                                        {forfeited.has(player.player_id) && (
                                            // Out for a third strike, so not in the tournament
                                            <Chip
                                                color="error"
                                                label="Forfeited"
                                                size="small"
                                                title="Forfeited the rest of the session, and isn't eligible for the tournament"
                                                variant="outlined"
                                            />
                                        )}
                                    </Box>
                                    <Typography
                                        color="text.secondary"
                                        sx={{ display: { md: 'none' } }}
                                        variant="body2"
                                    >
                                        {formatRecord(player.stats)}
                                        {player.rating !== undefined && ` · Rating ${player.rating}`}
                                    </Typography>
                                </TableCell>
                                <TableCell align="right" sx={wideOnly}>
                                    {formatRecord(player.stats)}
                                </TableCell>
                                {showRating && (
                                    <>
                                        <TableCell align="right" sx={wideOnly}>
                                            {player.rating}
                                        </TableCell>
                                        <TableCell
                                            align="right"
                                            sx={{ ...wideOnly, color: 'text.secondary' }}
                                        >
                                            {player.games_played}
                                        </TableCell>
                                    </>
                                )}
                                <TableCell align="right">
                                    <Typography component="span" sx={{ lineHeight: 1 }} variant="h5">
                                        {player.stats.points}
                                    </Typography>
                                </TableCell>
                            </TableRow>
                        )
                    })}
                </TableBody>
            </Table>
        </Card>
    )
}
