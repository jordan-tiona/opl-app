import {
    Card,
    Chip,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    Typography,
} from '@mui/material'
import { Link as RouterLink } from 'react-router'

import { srOnly, WideCell } from '~/components/common'
import { backTo, useAuth } from '~/lib'
import { useSessionForfeits } from '~/lib/react-query'

import {
    NameLine,
    PhoneDetails,
    PlayerCell,
    PlayerLink,
    PlayerRow,
    Points,
    Rank,
    Standings,
} from './standings-table.styles'

export interface StandingsRow {
    player_id: number
    first_name: string
    last_name: string
    /** Left out of past sessions, where today's rating would be misleading */
    rating?: number
    games_played?: number
    stats: { wins: number; losses: number; points: number; byes: number }
}

/** e.g. "5–3", or "5–3, 1 bye" */
const formatRecord = ({ wins, losses, byes }: StandingsRow['stats']): string =>
    `${wins}–${losses}${byes ? `, ${byes} ${byes === 1 ? 'bye' : 'byes'}` : ''}`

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
            <Standings>
                <TableHead>
                    <TableRow>
                        <TableCell>
                            <span style={srOnly}>Rank</span>
                        </TableCell>
                        <TableCell>Player</TableCell>
                        <WideCell align="right">
                            Record
                        </WideCell>
                        {showRating && (
                            <>
                                <WideCell align="right">
                                    Rating
                                </WideCell>
                                <WideCell align="right">
                                    Games
                                </WideCell>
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
                            <PlayerRow isYou={isYou} key={player.player_id}>
                                <TableCell>
                                    <Rank rank={index + 1}>{index + 1}</Rank>
                                </TableCell>
                                <PlayerCell>
                                    <NameLine>
                                        {backLabel ? (
                                            <PlayerLink
                                                color="inherit"
                                                component={RouterLink}
                                                {...backTo(backLabel)}
                                                to={`/players/${player.player_id}`}
                                                underline="hover"
                                            >
                                                {name}
                                            </PlayerLink>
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
                                    </NameLine>
                                    <PhoneDetails>
                                        {formatRecord(player.stats)}
                                        {player.rating !== undefined && ` · Rating ${player.rating}`}
                                    </PhoneDetails>
                                </PlayerCell>
                                <WideCell align="right">
                                    {formatRecord(player.stats)}
                                </WideCell>
                                {showRating && (
                                    <>
                                        <WideCell align="right">
                                            {player.rating}
                                        </WideCell>
                                        <WideCell align="right" sx={{ color: 'text.secondary' }}>
                                            {player.games_played}
                                        </WideCell>
                                    </>
                                )}
                                <TableCell align="right">
                                    <Points>{player.stats.points}</Points>
                                </TableCell>
                            </PlayerRow>
                        )
                    })}
                </TableBody>
            </Standings>
        </Card>
    )
}
