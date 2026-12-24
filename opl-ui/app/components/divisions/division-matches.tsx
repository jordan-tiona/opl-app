import { ArrowForward as ArrowForwardIcon } from '@mui/icons-material'
import {
    Alert,
    Box,
    Button,
    Card,
    CardContent,
    CircularProgress,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material'
import { useCallback, useMemo, useState } from 'react'
import { Link as RouterLink } from 'react-router'

import { MatchAccordion, MatchCard } from '~/components/matches'
import { matchesPageUrl, recentMatches, type Session } from '~/lib'
import { useDivisions, useMarkIncompletedMatch, useMatches, useAllPlayers } from '~/lib/react-query'

interface DivisionMatchesProps {
    divisionId: number
    /** The session to show matches from. Without one, every match in the division counts. */
    session: Session | null
    /** Shown under the heading, such as the session's or the division's name */
    subtitle?: string
}

/** A division's matches from this week back, with a link to all of them on the matches page. */
export const DivisionMatches: React.FC<DivisionMatchesProps> = ({
    divisionId,
    session,
    subtitle,
}) => {
    const theme = useTheme()
    const isMobile = useMediaQuery(theme.breakpoints.down('md'))
    const {
        data: matches,
        isLoading,
        error,
    } = useMatches({ division_id: divisionId, session_id: session?.session_id })
    const { data: players } = useAllPlayers()
    const { data: divisions } = useDivisions()
    // The matches page can't filter by a division that has been deleted
    const isDeleted = !!divisions && !divisions.some((d) => d.division_id === divisionId)
    const markIncompleted = useMarkIncompletedMatch()
    const [expanded, setExpanded] = useState<number | null>(null)
    const toggle = useCallback(
        (matchId: number) => setExpanded((prev) => (prev === matchId ? null : matchId)),
        [],
    )
    const recent = useMemo(() => recentMatches(matches ?? []), [matches])
    const MatchRow = isMobile ? MatchCard : MatchAccordion

    return (
        <Box>
            <Box
                sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 1,
                    mb: 3,
                }}
            >
                <Box>
                    <Typography variant="h6">Recent Matches</Typography>
                    {subtitle && (
                        <Typography color="text.secondary" variant="body2">
                            {subtitle}
                        </Typography>
                    )}
                </Box>
                <Button
                    component={RouterLink}
                    endIcon={<ArrowForwardIcon />}
                    to={matchesPageUrl(isDeleted ? null : divisionId, session)}
                    variant="outlined"
                >
                    All Matches
                </Button>
            </Box>

            {isLoading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                    <CircularProgress />
                </Box>
            ) : error ? (
                <Alert severity="error">Failed to load matches: {error.message}</Alert>
            ) : recent.length === 0 ? (
                <Card>
                    <CardContent>
                        <Typography align="center" color="text.secondary">
                            No matches yet.
                        </Typography>
                    </CardContent>
                </Card>
            ) : (
                recent.map((match) => (
                    <MatchRow
                        expanded={expanded === match.match_id}
                        key={match.match_id}
                        match={match}
                        players={players ?? []}
                        onMarkIncompleted={(id) => markIncompleted.mutate(id)}
                        onToggle={toggle}
                    />
                ))
            )}
        </Box>
    )
}
