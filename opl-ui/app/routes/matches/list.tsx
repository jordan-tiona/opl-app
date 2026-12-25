import {
    Alert,
    Box,
    Button,
    Card,
    CircularProgress,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'

import { SheetDialog } from '~/components/common'
import { FilterIcon, PrintIcon } from '~/components/icons'
import {
    type CompletionFilter,
    MatchFilters,
    MatchList,
} from '~/components/matches'
import { isPastDue, type Player, readMatchFilters, toLocalDateString } from '~/lib'
import { useMarkIncompletedMatch, useMatches, useAllPlayers } from '~/lib/react-query'

const MatchesPage: React.FC = () => {
    const theme = useTheme()
    const isMobile = useMediaQuery(theme.breakpoints.down('md'))

    const today = new Date()
    const monday = new Date(today)

    monday.setDate(today.getDate() - (today.getDay() === 0 ? 6 : today.getDay() - 1))

    const startOfWeek = toLocalDateString(monday)
    const nextWeek = new Date(today)

    nextWeek.setDate(today.getDate() + 7)

    const endOfNextWeek = toLocalDateString(nextWeek)

    // A link from another page (a division's "All Matches") can set the starting filters
    const [searchParams] = useSearchParams()
    const [linked] = useState(() => readMatchFilters(searchParams))

    const [dateRange, setDateRange] = useState(
        linked
            ? { start: linked.start, end: linked.end }
            : { start: startOfWeek, end: endOfNextWeek },
    )
    const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null)
    const [sessionId, setSessionId] = useState<number | null>(linked?.sessionId ?? null)
    const [divisionId, setDivisionId] = useState<number | null>(linked?.divisionId ?? null)
    const [completionFilter, setCompletionFilter] = useState<CompletionFilter>('all')
    const [hasExpandedDateRange, setHasExpandedDateRange] = useState(false)
    const [filtersOpen, setFiltersOpen] = useState(false)

    // Count active filters (non-default values) for badge
    const activeFilterCount = useMemo(() => {
        let count = 0

        if (selectedPlayer) {count++}

        if (sessionId !== null) {count++}

        if (divisionId !== null) {count++}

        if (completionFilter !== 'all') {count++}

        return count
    }, [selectedPlayer, sessionId, divisionId, completionFilter])

    // Automatically expand date range to 1 year when a player is first selected
    useEffect(() => {
        if (selectedPlayer && !hasExpandedDateRange) {
            const oneYearAgo = new Date()

            oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1)
            const oneYearFromNow = new Date()

            oneYearFromNow.setFullYear(oneYearFromNow.getFullYear() + 1)

            setDateRange({
                start: toLocalDateString(oneYearAgo),
                end: toLocalDateString(oneYearFromNow),
            })
            setHasExpandedDateRange(true)
        } else if (!selectedPlayer && hasExpandedDateRange) {
            // Reset the flag when player filter is cleared
            setHasExpandedDateRange(false)
        }
    }, [selectedPlayer, hasExpandedDateRange])

    const markIncompletedMatch = useMarkIncompletedMatch()

    const matchParams = useMemo(() => {
        const params: {
            start_date?: string
            end_date?: string
            player_id?: number
            session_id?: number
            division_id?: number
            completed?: boolean
        } = {}

        if (dateRange.start) {
            params.start_date = dateRange.start
        }

        if (dateRange.end) {
            params.end_date = dateRange.end
        }

        if (selectedPlayer) {
            params.player_id = selectedPlayer.player_id
        }

        if (sessionId !== null) {
            params.session_id = sessionId
        }

        if (divisionId !== null) {
            params.division_id = divisionId
        }

        if (completionFilter === 'completed') {
            params.completed = true
        }

        if (completionFilter === 'scheduled') {
            params.completed = false
        }

        return params
    }, [dateRange, selectedPlayer, sessionId, divisionId, completionFilter])

    const {
        data: matches,
        isLoading: matchesLoading,
        error: matchesError,
    } = useMatches(matchParams)
    const { data: players, isLoading: playersLoading } = useAllPlayers()

    const isLoading = matchesLoading || playersLoading

    const sortedMatches = useMemo(() => {
        if (!matches) {
            return []
        }

        return [...matches].sort((a, b) => {
            if (a.completed !== b.completed) {
                return a.completed ? 1 : -1
            }

            const aPastDue = isPastDue(a)
            const bPastDue = isPastDue(b)

            if (aPastDue !== bPastDue) {
                return aPastDue ? 1 : -1
            }

            return new Date(a.scheduled_date).getTime() - new Date(b.scheduled_date).getTime()
        })
    }, [matches])

    if (matchesError) {
        return <Alert severity="error">Failed to load matches: {matchesError.message}</Alert>
    }

    const filterProps = {
        dateRange,
        onDateRangeChange: setDateRange,
        selectedPlayer,
        onPlayerChange: setSelectedPlayer,
        sessionId,
        onSessionIdChange: setSessionId,
        divisionId,
        onDivisionIdChange: setDivisionId,
        completionFilter,
        onCompletionFilterChange: setCompletionFilter,
        players: players ?? [],
    }

    const count = `${sortedMatches.length} ${sortedMatches.length === 1 ? 'Match' : 'Matches'}`

    return (
        <Box sx={{ maxWidth: 1360 }}>
            <Box
                sx={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: 1,
                    mb: 2.5,
                    '& .MuiButton-root': { minHeight: 44 },
                }}
            >
                <Typography component="h1" sx={{ flexGrow: 1 }} variant="h4">
                    Matches
                </Typography>
                {divisionId !== null && (
                    <Button
                        href={`/matches/print?date=${dateRange.start}&division_id=${divisionId}`}
                        rel="noopener"
                        startIcon={<PrintIcon />}
                        target="_blank"
                        variant="outlined"
                    >
                        Print All
                    </Button>
                )}
                {isMobile && (
                    <Button
                        startIcon={<FilterIcon />}
                        variant="outlined"
                        onClick={() => setFiltersOpen(true)}
                    >
                        Filters{activeFilterCount > 0 && ` (${activeFilterCount})`}
                    </Button>
                )}
            </Box>

            {!isMobile && <MatchFilters {...filterProps} />}
            {isMobile && filtersOpen && (
                <SheetDialog title="Filters" onClose={() => setFiltersOpen(false)}>
                    <MatchFilters {...filterProps} />
                    <Button size="large" variant="contained" onClick={() => setFiltersOpen(false)}>
                        {isLoading ? 'Show Matches' : `Show ${count}`}
                    </Button>
                </SheetDialog>
            )}

            {isLoading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                    <CircularProgress />
                </Box>
            ) : sortedMatches.length === 0 ? (
                <Card sx={{ p: 3 }}>
                    <Typography color="text.secondary">No matches fit these filters.</Typography>
                </Card>
            ) : (
                <>
                    <Typography
                        color="text.secondary"
                        component="h2"
                        sx={{ mb: 1 }}
                        variant="body1"
                    >
                        {count}
                    </Typography>
                    <MatchList
                        matches={sortedMatches}
                        players={players ?? []}
                        onMarkIncompleted={(id) => markIncompletedMatch.mutate(id)}
                    />
                </>
            )}
        </Box>
    )
}

export default MatchesPage
