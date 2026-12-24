import { Button, Stack, TextField, Typography } from '@mui/material'
import { useState } from 'react'

import { SheetDialog } from '~/components/common'
import {
    describeSchedule,
    type Division,
    getSuggestedStartDate,
    getSuggestedWeeks,
    useSnackbar,
} from '~/lib'
import { useDivisionPlayers, useScheduleRoundRobin, useSessionForfeits } from '~/lib/react-query'

const MAX_WEEKS = 52

/** One division's line in the dialog: what the chosen length gives its players. */
const DivisionPlan: React.FC<{
    division: Division
    weeks: number
    /** Players who are out of the session, so they aren't scheduled */
    forfeited: Set<number>
}> = ({ division, weeks, forfeited }) => {
    const { data } = useDivisionPlayers(division.division_id)
    const players = data?.filter((p) => !forfeited.has(p.player_id))

    return (
        <Typography color="text.secondary" variant="body2">
            <strong>{division.name}</strong>
            {players && ` (${players.length} players): ${describeSchedule(players.length, weeks)}`}
        </Typography>
    )
}

interface ScheduleRoundRobinDialogProps {
    onClose: () => void
    sessionId: number
    /** The day of the session's first match, if it has a schedule */
    sessionStart: string | null
    /** The day of its last one */
    sessionEnd: string | null
    /** The session's divisions, to show what the schedule gives each */
    divisions: Division[]
}

/** Render it only while it's open. */
export const ScheduleRoundRobinDialog: React.FC<ScheduleRoundRobinDialogProps> = ({
    onClose,
    sessionId,
    sessionStart,
    sessionEnd,
    divisions,
}) => {
    const scheduleRoundRobin = useScheduleRoundRobin()
    const { data: forfeits } = useSessionForfeits(sessionId)
    const forfeited = new Set(forfeits?.map((f) => f.player_id))
    const { showSnackbar } = useSnackbar()
    const [startDate, setStartDate] = useState(() => getSuggestedStartDate(sessionStart))
    const [weeks, setWeeks] = useState(() => getSuggestedWeeks(sessionStart, sessionEnd))
    const [race, setRace] = useState(3)

    const handleSubmit = async () => {
        try {
            const scheduledMatches = await scheduleRoundRobin.mutateAsync({
                session_id: sessionId,
                start_date: `${startDate}T00:00:00`,
                weeks,
                race,
            })

            showSnackbar(`Successfully scheduled ${scheduledMatches.length} matches`, 'success')
            onClose()
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to schedule round robin', 'error')
        }
    }

    return (
        <SheetDialog title="Schedule Round Robin" onClose={onClose}>
            <TextField
                fullWidth
                required
                label="Start Date"
                slotProps={{ inputLabel: { shrink: true } }}
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
            />
            <TextField
                fullWidth
                required
                label="Race to"
                slotProps={{ htmlInput: { min: 1 } }}
                type="number"
                value={race}
                onChange={(e) => setRace(Math.max(1, parseInt(e.target.value) || 1))}
            />
            <TextField
                fullWidth
                required
                helperText="One match a week. Byes count as weeks."
                label="Weeks"
                slotProps={{ htmlInput: { min: 1, max: MAX_WEEKS } }}
                type="number"
                value={weeks}
                onChange={(e) =>
                    setWeeks(Math.min(MAX_WEEKS, Math.max(1, parseInt(e.target.value) || 1)))
                }
            />
            <Stack spacing={0.75} sx={{ py: 0.5 }}>
                {divisions
                    .filter((d) => d.active)
                    .map((d) => (
                        <DivisionPlan
                            division={d}
                            forfeited={forfeited}
                            key={d.division_id}
                            weeks={weeks}
                        />
                    ))}
            </Stack>
            <Button
                disabled={scheduleRoundRobin.isPending || !startDate}
                size="large"
                variant="contained"
                onClick={handleSubmit}
            >
                {scheduleRoundRobin.isPending ? 'Scheduling...' : 'Generate Schedule'}
            </Button>
            <Button onClick={onClose}>Cancel</Button>
        </SheetDialog>
    )
}
