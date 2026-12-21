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

import { DEFAULT_SESSION_WEEKS, describeSchedule, type Division, useSnackbar } from '~/lib'
import { useDivisionPlayers, useScheduleRoundRobin } from '~/lib/react-query'

const MAX_WEEKS = 52

/** One division's line in the dialog: what the chosen length gives its players. */
const DivisionPlan: React.FC<{ division: Division; weeks: number }> = ({ division, weeks }) => {
    const { data: players } = useDivisionPlayers(division.division_id)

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
    defaultStartDate: string | null
    /** The session's divisions, to show what the schedule gives each */
    divisions: Division[]
}

export const ScheduleRoundRobinDialog: React.FC<ScheduleRoundRobinDialogProps> = ({
    open,
    onClose,
    sessionId,
    defaultStartDate,
    divisions,
}: ScheduleRoundRobinDialogProps) => {
    const scheduleRoundRobin = useScheduleRoundRobin()
    const { showSnackbar } = useSnackbar()
    const [startDate, setStartDate] = useState(defaultStartDate ?? '')
    const [weeks, setWeeks] = useState(DEFAULT_SESSION_WEEKS)
    const [race, setRace] = useState(3)

    useEffect(() => {
        if (open) {
            setStartDate(defaultStartDate ?? '')
            setWeeks(DEFAULT_SESSION_WEEKS)
            setRace(3)
        }
    }, [open, defaultStartDate])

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
                        type="number"
                        slotProps={{ htmlInput: { min: 1 } }}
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
                                <DivisionPlan division={d} key={d.division_id} weeks={weeks} />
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
