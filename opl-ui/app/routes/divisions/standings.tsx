import { EmojiEvents as EmojiEventsIcon } from '@mui/icons-material'
import {
    Alert,
    Box,
    Card,
    CardContent,
    Chip,
    CircularProgress,
    Link,
    MenuItem,
    Paper,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TextField,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material'
import { amber, brown, grey } from '@mui/material/colors'
import { useMemo, useRef } from 'react'
import { Link as RouterLink, useSearchParams } from 'react-router'

import { MOBILE_BAR_HEIGHT } from '~/components/layout'
import {
    getCurrentSession,
    getPastSessions,
    type Player,
    type PlayerScore,
    type Session,
    useAuth,
} from '~/lib'
import {
    useDivisionPlayers,
    useDivisions,
    usePlayerDivisions,
    usePlayers,
    useScores,
    useSessionForfeits,
    useSessions,
    useSessionStandings,
} from '~/lib/react-query'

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

interface StandingsRow {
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

/** Puts the division in standings order. Players who haven't played yet go last, by rating. */
const buildSortedStandings = (players: Player[], scores: PlayerScore[]): StandingsRow[] => {
    const playersById = new Map(players.map((p) => [p.player_id, p]))
    const played = scores.flatMap(({ player_id, score, wins, losses, byes }) => {
        const player = playersById.get(player_id)

        return player ? [{ ...player, stats: { wins, losses, points: score, byes } }] : []
    })
    const playedIds = new Set(scores.map((s) => s.player_id))
    const notPlayed = players
        .filter((p) => !playedIds.has(p.player_id))
        .sort((a, b) => b.rating - a.rating)
        .map((p) => ({ ...p, stats: { wins: 0, losses: 0, points: 0, byes: 0 } }))

    return [...played, ...notPlayed]
}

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
const PlayerName: React.FC<{ player: StandingsRow; linked: boolean; bold: boolean; stretch?: boolean }> = ({
    player,
    linked,
    bold,
    stretch,
}) => {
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
            sx={stretch ? { display: 'block', '&::after': { content: '""', position: 'absolute', inset: 0 } } : undefined}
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

const StandingsCards: React.FC<{ players: StandingsRow[]; linked: boolean; forfeited: Set<number> }> = ({
    players,
    linked,
    forfeited,
}) => (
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
                                <PlayerName stretch bold={rank <= 3} linked={linked} player={player} />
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

const StandingsTable: React.FC<{
    players: StandingsRow[]
    isMobile: boolean
    linked?: boolean
    sessionId: number
}> = ({ players, isMobile, linked = false, sessionId }) => {
    const { data: forfeits } = useSessionForfeits(sessionId)
    const forfeited = new Set(forfeits?.map((f) => f.player_id))
    const showRating = players.some((p) => p.rating !== undefined)

    if (isMobile) {return <StandingsCards forfeited={forfeited} linked={linked} players={players} />}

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
                                            <Typography fontWeight={600}>{player.rating}</Typography>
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

const SessionStandings: React.FC<{
    sessionId: number
    sessionName: string
    divisionId: number
    isMobile: boolean
    sectionRef: (el: HTMLDivElement | null) => void
}> = ({ sessionId, sessionName, divisionId, isMobile, sectionRef }) => {
    const { data: divisionPlayers } = useDivisionPlayers(divisionId)
    const { data: scores, isLoading } = useScores(sessionId, divisionId)

    const sorted = useMemo(() => {
        if (!divisionPlayers || !scores) {return []}

        return buildSortedStandings(divisionPlayers, scores)
    }, [divisionPlayers, scores])

    return (
        <Box ref={sectionRef} sx={{ mb: 4 }}>
            <Typography gutterBottom variant="h5">
                {sessionName}
            </Typography>
            {isLoading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                    <CircularProgress />
                </Box>
            ) : sorted.length === 0 ? (
                <Paper sx={{ p: 4, textAlign: 'center' }}>
                    <Typography color="text.secondary">No players in this division</Typography>
                </Paper>
            ) : (
                <StandingsTable linked isMobile={isMobile} players={sorted} sessionId={sessionId} />
            )}
        </Box>
    )
}

/** The final standings of a session that has ended */
const PastStandings: React.FC<{ session: Session; isMobile: boolean }> = ({ session, isMobile }) => {
    const { data: divisions, isLoading, error } = useSessionStandings(session.session_id)

    if (error) {
        return <Alert severity="error">Failed to load standings: {error.message}</Alert>
    }

    if (isLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                <CircularProgress />
            </Box>
        )
    }

    if (!divisions?.length) {
        return (
            <Paper sx={{ p: 4, textAlign: 'center' }}>
                <Typography color="text.secondary">No matches were played in this session</Typography>
            </Paper>
        )
    }

    return divisions.map((division) => (
        <Box key={division.division_id} sx={{ mb: 4 }}>
            <Typography gutterBottom variant="h5">
                {division.division_name}
            </Typography>
            <StandingsTable
                isMobile={isMobile}
                players={division.standings.map(({ score, wins, losses, byes, ...player }) => ({
                    player_id: player.player_id,
                    first_name: player.first_name,
                    last_name: player.last_name,
                    stats: { wins, losses, points: score, byes },
                }))}
                sessionId={session.session_id}
            />
        </Box>
    ))
}

export const StandingsPage: React.FC = () => {
    const theme = useTheme()
    const isMobile = useMediaQuery(theme.breakpoints.down('md'))
    const [searchParams, setSearchParams] = useSearchParams()
    const { data: sessions, isLoading } = useSessions()
    const pastSessions = useMemo(() => getPastSessions(sessions ?? []), [sessions])
    const hasCurrent = !!sessions?.some((s) => s.active)
    // In the URL, so reloading keeps it and a past session can be linked to. Between sessions,
    // the page opens on the last one.
    const past =
        pastSessions.find((s) => s.session_id === Number(searchParams.get('session'))) ??
        (hasCurrent ? undefined : pastSessions[0])

    return (
        <Box>
            <Typography gutterBottom variant="h3">
                Standings
            </Typography>

            {pastSessions.length > 0 && (
                <TextField
                    select
                    label="Session"
                    size="small"
                    sx={{ mt: 1, mb: 3, width: { xs: '100%', sm: 280 } }}
                    value={past?.session_id ?? 'current'}
                    onChange={(e) =>
                        setSearchParams(
                            e.target.value === 'current' ? {} : { session: e.target.value },
                            { replace: true },
                        )
                    }
                >
                    {hasCurrent && <MenuItem value="current">Current</MenuItem>}
                    {pastSessions.map((s) => (
                        <MenuItem key={s.session_id} value={s.session_id}>
                            {s.name}
                        </MenuItem>
                    ))}
                </TextField>
            )}

            {isLoading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                    <CircularProgress />
                </Box>
            ) : past ? (
                <PastStandings isMobile={isMobile} session={past} />
            ) : (
                <CurrentStandings />
            )}
        </Box>
    )
}

const CurrentStandings: React.FC = () => {
    const { user } = useAuth()
    const theme = useTheme()
    const isMobile = useMediaQuery(theme.breakpoints.down('md'))
    const { data: players, isLoading: playersLoading, error } = usePlayers()
    const { data: divisions, isLoading: divisionsLoading } = useDivisions()
    const { data: sessions, isLoading: sessionsLoading } = useSessions({ active: true })
    const { data: playerDivisions, isLoading: playerDivisionsLoading } = usePlayerDivisions(user?.player_id ?? 0, true)
    const sectionRefs = useRef<Map<number, HTMLDivElement>>(new Map())
    const navRef = useRef<HTMLDivElement>(null)

    // For non-admin: find the session they're playing in, and their division in it
    const playerActiveSession = getCurrentSession(
        sessions?.filter((s) => playerDivisions?.some((d) => s.division_ids.includes(d.division_id))) ?? [],
    )
    const targetDivisionId = user?.is_admin
        ? null
        : (playerDivisions?.find((d) => playerActiveSession?.division_ids.includes(d.division_id))?.division_id ?? null)

    const { data: targetDivisionPlayers } = useDivisionPlayers(targetDivisionId ?? 0)

    const { data: scores, isLoading: scoresLoading } = useScores(playerActiveSession?.session_id ?? 0, targetDivisionId ?? undefined)

    const isLoading = playersLoading || divisionsLoading || sessionsLoading || playerDivisionsLoading || scoresLoading

    const playerStandings = useMemo(() => {
        if (!players || !scores || user?.is_admin) {return []}

        const divPlayers = targetDivisionPlayers ?? []

        return buildSortedStandings(divPlayers, scores)
    }, [players, scores, targetDivisionPlayers, user?.is_admin])

    if (error) {
        return <Alert severity="error">Failed to load standings: {error.message}</Alert>
    }

    const activeSessions = sessions ?? []
    const divisionMap = new Map(divisions?.map((d) => [d.division_id, d.name]) ?? [])

    // Build session+division combos for admin view
    const adminCombos = activeSessions.flatMap((session) =>
        (divisions ?? [])
            .filter((division) => session.division_ids.includes(division.division_id))
            .map((division) => ({
                session,
                division,
                key: `${session.session_id}-${division.division_id}`,
            })),
    )
    const showSessionNav = user?.is_admin && adminCombos.length > 1

    // On a phone the top bar and the division chips both stay on screen, so land the division
    // just below them rather than underneath
    const scrollToCombo = (key: string) => {
        const section = sectionRefs.current.get(key as unknown as number)

        if (!section) {return}

        const covered = (isMobile ? MOBILE_BAR_HEIGHT : 0) + (navRef.current?.offsetHeight ?? 0)
        const top = window.scrollY + section.getBoundingClientRect().top - covered - 8

        window.scrollTo({ top, behavior: 'smooth' })
    }

    return (
        <>
            {showSessionNav && (
                <Box
                    ref={navRef}
                    sx={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 1,
                        mb: 3,
                        position: 'sticky',
                        top: { xs: MOBILE_BAR_HEIGHT, md: 0 },
                        zIndex: 10,
                        bgcolor: 'background.default',
                        py: 1,
                    }}
                >
                    {adminCombos.map(({ session, division, key }) => (
                        <Chip
                            clickable
                            color="primary"
                            key={key}
                            label={`${division.name} - ${session.name}`}
                            variant="outlined"
                            onClick={() => scrollToCombo(key)}
                        />
                    ))}
                </Box>
            )}

            {playersLoading || divisionsLoading || sessionsLoading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                    <CircularProgress />
                </Box>
            ) : user?.is_admin && adminCombos.length === 0 ? (
                <Paper sx={{ p: 4, textAlign: 'center' }}>
                    <Typography color="text.secondary">
                        No session is being played right now
                    </Typography>
                </Paper>
            ) : user?.is_admin && divisions && players ? (
                adminCombos.map(({ session, division, key }) => (
                    <SessionStandings
                        divisionId={division.division_id}
                        isMobile={isMobile}
                        key={key}
                        sectionRef={(el) => {
                            if (el) {sectionRefs.current.set(key as unknown as number, el)}
                            else {sectionRefs.current.delete(key as unknown as number)}
                        }}
                        sessionId={session.session_id}
                        sessionName={`${division.name} - ${session.name}`}
                    />
                ))
            ) : isLoading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                    <CircularProgress />
                </Box>
            ) : playerStandings.length === 0 ? (
                <Paper sx={{ p: 4, textAlign: 'center' }}>
                    <Typography color="text.secondary">
                        {playerActiveSession ? 'No players found' : 'No session is being played right now'}
                    </Typography>
                </Paper>
            ) : (
                <>
                    {playerActiveSession && targetDivisionId && (
                        <Typography gutterBottom color="text.secondary" variant="h5">
                            {divisionMap.get(targetDivisionId) ?? ''} - {playerActiveSession.name}
                        </Typography>
                    )}
                    <StandingsTable
                        isMobile={isMobile}
                        players={playerStandings}
                        sessionId={playerActiveSession?.session_id ?? 0}
                    />
                </>
            )}
        </>
    )
}

export default StandingsPage
