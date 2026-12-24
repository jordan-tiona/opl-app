import { Autocomplete, Box, MenuItem, TextField, useMediaQuery, useTheme } from '@mui/material'
import { useMemo } from 'react'
import DatePicker from 'react-datepicker'

import { type Player, toLocalDateString } from '~/lib'
import { useDivisions, useSessions } from '~/lib/react-query'

export type CompletionFilter = 'all' | 'completed' | 'scheduled'

interface MatchFiltersProps {
    dateRange: { start: string; end: string }
    onDateRangeChange: (dateRange: { start: string; end: string }) => void
    selectedPlayer: Player | null
    onPlayerChange: (player: Player | null) => void
    sessionId: number | null
    onSessionIdChange: (sessionId: number | null) => void
    divisionId: number | null
    onDivisionIdChange: (divisionId: number | null) => void
    completionFilter: CompletionFilter
    onCompletionFilterChange: (filter: CompletionFilter) => void
    players: Player[]
}

export const MatchFilters: React.FC<MatchFiltersProps> = ({
    dateRange,
    onDateRangeChange,
    selectedPlayer,
    onPlayerChange,
    sessionId,
    onSessionIdChange,
    divisionId,
    onDivisionIdChange,
    completionFilter,
    onCompletionFilterChange,
    players,
}: MatchFiltersProps) => {
    const theme = useTheme()
    const isMobile = useMediaQuery(theme.breakpoints.down('md'))
    const { data: sessions } = useSessions()
    const { data: divisions } = useDivisions()

    const sortedPlayers = useMemo(() => {
        return [...players].sort((a, b) => {
            const lastNameCompare = a.last_name.localeCompare(b.last_name)

            if (lastNameCompare !== 0) {
                return lastNameCompare
            }

            return a.first_name.localeCompare(b.first_name)
        })
    }, [players])

    return (
        <Box
            sx={{
                display: 'grid',
                gap: 1.5,
                gridTemplateColumns: {
                    xs: 'minmax(0, 1fr)',
                    // Wide enough for both dates
                    md: 'repeat(auto-fit, minmax(235px, 1fr))',
                    lg: 'minmax(235px, 1.3fr) repeat(4, minmax(0, 1fr))',
                },
                mb: { md: 2.5 },
            }}
        >
            {/* The open calendar is placed next to the input, so without this it would take a column */}
            <div>
                <DatePicker
                    selectsRange
                    customInput={
                        <input
                            aria-label="Dates"
                            className="date-range-picker-input"
                            // A phone's keyboard would cover the calendar. Real keyboards still work.
                            inputMode="none"
                        />
                    }
                    dateFormat="MMM d, yyyy"
                    endDate={dateRange.end ? new Date(dateRange.end + 'T00:00:00') : null}
                    placeholderText="Any dates"
                    startDate={dateRange.start ? new Date(dateRange.start + 'T00:00:00') : null}
                    // Over the whole screen, because the sheet the filters are in would cut it off
                    withPortal={isMobile}
                    wrapperClassName="date-range-picker"
                    onChange={([start, end]) => {
                        onDateRangeChange({
                            start: start ? toLocalDateString(start) : '',
                            end: end ? toLocalDateString(end) : '',
                        })
                    }}
                />
            </div>

            <Autocomplete
                filterOptions={(options, { inputValue }) => {
                    const term = inputValue.toLowerCase()

                    return options.filter(
                        (p) =>
                            `${p.first_name} ${p.last_name}`.toLowerCase().includes(term) ||
                            String(p.player_id).includes(term),
                    )
                }}
                getOptionKey={(option) => option.player_id}
                getOptionLabel={(option) =>
                    `${option.first_name} ${option.last_name} (#${option.player_id})`
                }
                isOptionEqualToValue={(option, value) => option.player_id === value.player_id}
                options={sortedPlayers}
                renderInput={(params) => <TextField {...params} label="Player" />}
                value={selectedPlayer}
                onChange={(_, value) => onPlayerChange(value)}
            />

            <TextField
                select
                label="Session"
                slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
                value={sessionId ?? ''}
                onChange={(e) => onSessionIdChange(Number(e.target.value) || null)}
            >
                <MenuItem value="">All</MenuItem>
                {sessions?.map((s) => (
                    <MenuItem key={s.session_id} value={s.session_id}>
                        {s.name}
                    </MenuItem>
                ))}
            </TextField>

            <TextField
                select
                label="Division"
                slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
                value={divisionId ?? ''}
                onChange={(e) => onDivisionIdChange(Number(e.target.value) || null)}
            >
                <MenuItem value="">All</MenuItem>
                {divisions?.map((d) => (
                    <MenuItem key={d.division_id} value={d.division_id}>
                        {d.name}
                    </MenuItem>
                ))}
            </TextField>

            <TextField
                select
                label="Status"
                value={completionFilter}
                onChange={(e) => onCompletionFilterChange(e.target.value as CompletionFilter)}
            >
                <MenuItem value="all">All</MenuItem>
                <MenuItem value="completed">Completed</MenuItem>
                <MenuItem value="scheduled">Scheduled</MenuItem>
            </TextField>
        </Box>
    )
}
