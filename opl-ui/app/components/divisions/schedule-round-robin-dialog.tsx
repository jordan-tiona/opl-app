import {
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    TextField,
    Typography,
} from '@mui/material'
import { useEffect, useState } from 'react'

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
    open: boolean
    onClose: () => void
    sessionId: number
    /** The day of the session's first match, if it has a schedule */
    sessionStart: string | null
    /** The day of its last one */
    sessionEnd: string | null
    /** The session's divisions, to show what the schedule gives each */
    divisions: Division[]
}

export const ScheduleRoundRobinDialog: React.FC<ScheduleRoundRobinDialogProps> = ({
    open,
    onClose,
    sessionId,
    sessionStart,
    sessionEnd,
    divisions,
}: ScheduleRoundRobinDialogProps) => {
    const scheduleRoundRobin = useScheduleRoundRobin()
    const { data: forfeits } = useSessionForfeits(open ? sessionId : 0)
    const forfeited = new Set(forfeits?.map((f) => f.player_id))
    const { showSnackbar } = useSnackbar()
    const suggestedStartDate = getSuggestedStartDate(sessionStart)
    const [startDate, setStartDate] = useState(suggestedStartDate)
    const suggestedWeeks = getSuggestedWeeks(sessionStart, sessionEnd)
    const [weeks, setWeeks] = useState(suggestedWeeks)
    const [race, setRace] = useState(3)

    useEffect(() => {
        if (open) {
            setStartDate(suggestedStartDate)
            setWeeks(suggestedWeeks)
            setRace(3)
        }
    }, [open, suggestedStartDate, suggestedWeeks])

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
        <Dialog fullWidth maxWidth="sm" open={open} onClose={onClose}>
            <DialogTitle>Schedule Round Robin</DialogTitle>
            <DialogContent>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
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
                            setWeeks(
                                Math.min(MAX_WEEKS, Math.max(1, parseInt(e.target.value) || 1)),
                            )
                        }
                    />
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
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
                    </Box>
                </Box>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>Cancel</Button>
                <Button
                    disabled={scheduleRoundRobin.isPending || !startDate}
                    variant="contained"
                    onClick={handleSubmit}
                >
                    {scheduleRoundRobin.isPending ? 'Scheduling...' : 'Generate Schedule'}
                </Button>
            </DialogActions>
        </Dialog>
    )
}
