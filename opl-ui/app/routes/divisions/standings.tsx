import { Alert, Box, Chip, MenuItem, TextField, Typography } from '@mui/material'
import { useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router'

import {
    DivisionStandings,
    NoStandings,
    PastStandings,
    standingsGridSx,
    StandingsLoading,
} from '~/components/standings'
import { getCurrentSession, getPastSessions, useAuth } from '~/lib'
import { useDivisions, usePlayerDivisions, useSessions } from '~/lib/react-query'

export const StandingsPage: React.FC = () => {
    const [searchParams, setSearchParams] = useSearchParams()
    const { data: sessions, error } = useSessions()
    const pastSessions = useMemo(() => getPastSessions(sessions ?? []), [sessions])
    const hasCurrent = !!sessions?.some((s) => s.active)
    // In the URL, so reloading keeps it and a past session can be linked to. Between sessions,
    // the page opens on the last one.
    const past =
        pastSessions.find((s) => s.session_id === Number(searchParams.get('session'))) ??
        (hasCurrent ? undefined : pastSessions[0])

    return (
        <>
            <Typography component="h1" sx={{ mb: 2 }} variant="h4">
                Standings
            </Typography>

            {pastSessions.length > 0 && (
                <TextField
                    select
                    label="Session"
                    sx={{ mb: 3, width: { xs: '100%', sm: 320 } }}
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

            {error ? (
                <Alert severity="error">Failed to load standings: {error.message}</Alert>
            ) : !sessions ? (
                <StandingsLoading />
            ) : past ? (
                <PastStandings session={past} />
            ) : (
                <CurrentStandings />
            )}
        </>
    )
}

/** The sessions being played now: every division for an admin, or the player's own. */
const CurrentStandings: React.FC = () => {
    const { user } = useAuth()
    const { data: divisions, error: divisionsError } = useDivisions()
    const { data: sessions, error: sessionsError } = useSessions({ active: true })
    const {
        data: ownDivisions,
        isLoading: ownLoading,
        error: ownError,
    } = usePlayerDivisions(user?.player_id ?? 0, true)
    // An admin sees every division, whichever are their own
    const error = divisionsError ?? sessionsError ?? (user?.is_admin ? null : ownError)
    const sectionRefs = useRef(new Map<string, HTMLElement>())
    const navRef = useRef<HTMLDivElement>(null)

    if (error) {
        return <Alert severity="error">Failed to load standings: {error.message}</Alert>
    }

    if (!divisions || !sessions || ownLoading) {
        return <StandingsLoading />
    }

    const all = sessions.flatMap((session) =>
        divisions
            .filter((division) => session.division_ids.includes(division.division_id))
            .map((division) => ({
                session,
                division,
                key: `${session.session_id}-${division.division_id}`,
            })),
    )
    const isOwn = (divisionId: number) => ownDivisions?.some((d) => d.division_id === divisionId)
    const ownSession = getCurrentSession(sessions.filter((s) => s.division_ids.some(isOwn)))
    const shown = user?.is_admin
        ? all
        : all
              .filter((c) => c.session === ownSession && isOwn(c.division.division_id))
              .slice(0, 1)

    if (shown.length === 0) {
        return <NoStandings>No session is being played right now.</NoStandings>
    }

    // The buttons stay on screen, so land the division just below them rather than underneath
    const scrollTo = (key: string) => {
        const section = sectionRefs.current.get(key)

        if (section) {
            const covered = navRef.current?.offsetHeight ?? 0
            const top = window.scrollY + section.getBoundingClientRect().top - covered - 8

            window.scrollTo({ top, behavior: 'smooth' })
        }
    }

    return (
        <>
            {shown.length > 1 && (
                <Box
                    aria-label="Divisions"
                    component="nav"
                    ref={navRef}
                    sx={{
                        position: 'sticky',
                        top: 0,
                        zIndex: 10,
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 1,
                        mb: 2,
                        py: 1,
                        bgcolor: 'background.default',
                    }}
                >
                    {shown.map(({ session, division, key }) => (
                        <Chip
                            clickable
                            key={key}
                            label={
                                sessions.length > 1
                                    ? `${division.name} · ${session.name}`
                                    : division.name
                            }
                            sx={{ height: 40, px: 0.5, borderRadius: 3, fontSize: '0.95rem' }}
                            variant="outlined"
                            onClick={() => scrollTo(key)}
                        />
                    ))}
                </Box>
            )}

            <Box sx={standingsGridSx}>
                {shown.map(({ session, division, key }) => (
                    <section
                        key={key}
                        ref={(el) => {
                            if (el) {
                                sectionRefs.current.set(key, el)
                            } else {
                                sectionRefs.current.delete(key)
                            }
                        }}
                    >
                        <Typography component="h2" variant="h5">
                            {division.name}
                        </Typography>
                        <Typography color="text.secondary" sx={{ mb: 1.25 }}>
                            {session.name}
                        </Typography>
                        <DivisionStandings
                            backLabel={user?.is_admin ? 'Standings' : undefined}
                            divisionId={division.division_id}
                            sessionId={session.session_id}
                        />
                    </section>
                ))}
            </Box>
        </>
    )
}

export default StandingsPage
