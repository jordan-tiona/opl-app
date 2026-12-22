import {
    Alert,
    Box,
    Chip,
    CircularProgress,
    MenuItem,
    Paper,
    TextField,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material'
import { useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router'

import { MOBILE_BAR_HEIGHT } from '~/components/layout'
import { PastStandings, StandingsTable, type StandingsRow } from '~/components/standings'
import { getCurrentSession, getPastSessions, type Player, type PlayerScore, useAuth } from '~/lib'
import {
    useDivisionPlayers,
    useDivisions,
    usePlayerDivisions,
    usePlayers,
    useScores,
    useSessions,
} from '~/lib/react-query'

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
        if (!divisionPlayers || !scores) {
            return []
        }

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
    const { data: playerDivisions, isLoading: playerDivisionsLoading } = usePlayerDivisions(
        user?.player_id ?? 0,
        true,
    )
    const sectionRefs = useRef<Map<number, HTMLDivElement>>(new Map())
    const navRef = useRef<HTMLDivElement>(null)

    // For non-admin: find the session they're playing in, and their division in it
    const playerActiveSession = getCurrentSession(
        sessions?.filter((s) =>
            playerDivisions?.some((d) => s.division_ids.includes(d.division_id)),
        ) ?? [],
    )
    const targetDivisionId = user?.is_admin
        ? null
        : (playerDivisions?.find((d) => playerActiveSession?.division_ids.includes(d.division_id))
              ?.division_id ?? null)

    const { data: targetDivisionPlayers } = useDivisionPlayers(targetDivisionId ?? 0)

    const { data: scores, isLoading: scoresLoading } = useScores(
        playerActiveSession?.session_id ?? 0,
        targetDivisionId ?? undefined,
    )

    const isLoading =
        playersLoading ||
        divisionsLoading ||
        sessionsLoading ||
        playerDivisionsLoading ||
        scoresLoading

    const playerStandings = useMemo(() => {
        if (!players || !scores || user?.is_admin) {
            return []
        }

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

        if (!section) {
            return
        }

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
                            if (el) {
                                sectionRefs.current.set(key as unknown as number, el)
                            } else {
                                sectionRefs.current.delete(key as unknown as number)
                            }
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
                        {playerActiveSession
                            ? 'No players found'
                            : 'No session is being played right now'}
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
