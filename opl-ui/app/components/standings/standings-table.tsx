import { EmojiEvents as EmojiEventsIcon } from '@mui/icons-material'
import {
    Box,
    Card,
    CardContent,
    Chip,
    Link,
    Paper,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Typography,
} from '@mui/material'
import { amber, brown, grey } from '@mui/material/colors'
import { Link as RouterLink } from 'react-router'

import { useSessionForfeits } from '~/lib/react-query'

const getRankColor = (rank: number) => {
    switch (rank) {
        case 1:
            return { bgcolor: amber[600], color: '#000' } // Gold
        case 2:
            return { bgcolor: grey[300], color: '#000' } // Silver
        case 3:
            return { bgcolor: brown[500], color: '#fff' } // Bronze
        default:
            return undefined
    }
}

export interface StandingsRow {
    player_id: number
    first_name: string
    last_name: string
    /** Left out of past sessions, where today's rating would be misleading */
    rating?: number
    games_played?: number
    stats: { wins: number; losses: number; points: number; byes: number }
}

/** e.g. "5-3", or "5-3, 1 bye" */
const formatRecord = ({ wins, losses, byes }: StandingsRow['stats']): string =>
    `${wins}-${losses}` + (byes ? `, ${byes} ${byes === 1 ? 'bye' : 'byes'}` : '')

const RankChip: React.FC<{ rank: number }> = ({ rank }) => {
    const rankColor = getRankColor(rank)

    if (rank <= 3) {
        return (
            <Chip
                icon={rank === 1 ? <EmojiEventsIcon /> : undefined}
                label={rank}
                size="small"
                sx={rankColor}
            />
        )
    }

    return <Typography color="text.secondary">#{rank}</Typography>
}

/** Admins can open a player's page from their name. On a phone, the whole card is the link. */
const PlayerName: React.FC<{
    player: StandingsRow
    linked: boolean
    bold: boolean
    stretch?: boolean
}> = ({ player, linked, bold, stretch }) => {
    const name = `${player.first_name} ${player.last_name}`

    if (!linked) {
        return (
            <Typography fontWeight={bold ? 600 : 400} noWrap={stretch}>
                {name}
            </Typography>
        )
    }

    return (
        <Link
            color="inherit"
            component={RouterLink}
            fontWeight={bold ? 600 : 400}
            noWrap={stretch}
            state={{ backLabel: 'Standings' }}
            sx={
                stretch
                    ? {
                          display: 'block',
                          '&::after': { content: '""', position: 'absolute', inset: 0 },
                      }
                    : undefined
            }
            to={`/players/${player.player_id}`}
            underline="hover"
        >
            {name}
        </Link>
    )
}

/** Out of the session for a third strike, so not eligible for the tournament */
const ForfeitedChip: React.FC = () => (
    <Chip
        color="error"
        label="Forfeited"
        size="small"
        sx={{ ml: 1, verticalAlign: 'middle' }}
        title="Forfeited the rest of the session, and isn't eligible for the tournament"
        variant="outlined"
    />
)

const StandingsCards: React.FC<{
    players: StandingsRow[]
    linked: boolean
    forfeited: Set<number>
}> = ({ players, linked, forfeited }) => (
    <Stack spacing={1.5}>
        {players.map((player, index) => {
            const rank = index + 1

            return (
                <Card
                    key={player.player_id}
                    sx={{ bgcolor: rank <= 3 ? 'action.hover' : 'inherit', position: 'relative' }}
                    variant="outlined"
                >
                    <CardContent sx={{ py: 1.5, px: 2, '&:last-child': { pb: 1.5 } }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                            <RankChip rank={rank} />
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                <PlayerName
                                    stretch
                                    bold={rank <= 3}
                                    linked={linked}
                                    player={player}
                                />
                                {forfeited.has(player.player_id) && <ForfeitedChip />}
                            </Box>
                            <Typography color="secondary.main" fontWeight={600}>
                                {player.stats.points} pts
                            </Typography>
                        </Box>
                        <Box
                            sx={{
                                display: 'flex',
                                gap: 2,
                                mt: 0.5,
                                ml: 5.5,
                            }}
                        >
                            <Typography color="text.secondary" variant="body2">
                                {formatRecord(player.stats)}
                            </Typography>
                            {player.rating !== undefined && (
                                <>
                                    <Typography color="text.secondary" variant="body2">
                                        Rating: {player.rating}
                                    </Typography>
                                    <Typography color="text.secondary" variant="body2">
                                        Games: {player.games_played}
                                    </Typography>
                                </>
                            )}
                        </Box>
                    </CardContent>
                </Card>
            )
        })}
    </Stack>
)

/** A division's standings in the order given: cards on a phone, a table otherwise. */
export const StandingsTable: React.FC<{
    players: StandingsRow[]
    isMobile: boolean
    linked?: boolean
    sessionId: number
}> = ({ players, isMobile, linked = false, sessionId }) => {
    const { data: forfeits } = useSessionForfeits(sessionId)
    const forfeited = new Set(forfeits?.map((f) => f.player_id))
    const showRating = players.some((p) => p.rating !== undefined)

    if (isMobile) {
        return <StandingsCards forfeited={forfeited} linked={linked} players={players} />
    }

    return (
        <TableContainer component={Paper}>
            <Table>
                <TableHead>
                    <TableRow>
                        <TableCell align="center" sx={{ width: 80 }}>
                            Rank
                        </TableCell>
                        <TableCell>Player</TableCell>
                        <TableCell align="right">Points</TableCell>
                        <TableCell align="right">Record</TableCell>
                        {showRating && (
                            <>
                                <TableCell align="right">Rating</TableCell>
                                <TableCell align="right">Games</TableCell>
                            </>
                        )}
                    </TableRow>
                </TableHead>
                <TableBody>
                    {players.map((player, index) => {
                        const rank = index + 1

                        return (
                            <TableRow
                                key={player.player_id}
                                sx={{ bgcolor: rank <= 3 ? 'action.hover' : 'inherit' }}
                            >
                                <TableCell align="center">
                                    <RankChip rank={rank} />
                                </TableCell>
                                <TableCell>
                                    <PlayerName bold={rank <= 3} linked={linked} player={player} />
                                    {forfeited.has(player.player_id) && <ForfeitedChip />}
                                </TableCell>
                                <TableCell align="right">
                                    <Typography color="secondary.main" fontWeight={600}>
                                        {player.stats.points}
                                    </Typography>
                                </TableCell>
                                <TableCell align="right">
                                    <Typography variant="body2">
                                        {formatRecord(player.stats)}
                                    </Typography>
                                </TableCell>
                                {showRating && (
                                    <>
                                        <TableCell align="right">
                                            <Typography fontWeight={600}>
                                                {player.rating}
                                            </Typography>
                                        </TableCell>
                                        <TableCell align="right">{player.games_played}</TableCell>
                                    </>
                                )}
                            </TableRow>
                        )
                    })}
                </TableBody>
            </Table>
        </TableContainer>
    )
}
