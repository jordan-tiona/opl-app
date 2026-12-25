import {
    Alert,
    Box,
    Button,
    FormControlLabel,
    MenuItem,
    Stack,
    Switch,
    TextField,
    Typography,
} from '@mui/material'
import { useMemo, useState } from 'react'

import {
    type Division,
    formatWeekRange,
    getMatchWeek,
    type Player,
    type PreviewMatch,
    type SchedulePreview as Preview,
} from '~/lib'

interface Week {
    /** The first of its matches' dates */
    date: string
    isWeekly: boolean
    matches: PreviewMatch[]
}

/** The matches by week, first week first, with the bye last in each. */
const groupByWeek = (matches: PreviewMatch[]): Week[] => {
    const weeks = new Map<number, PreviewMatch[]>()

    for (const match of matches) {
        const monday = getMatchWeek(match.scheduled_date)[0].getTime()

        weeks.set(monday, [...(weeks.get(monday) ?? []), match])
    }

    return [...weeks.entries()]
        .sort(([a], [b]) => a - b)
        .map(([, inWeek]) => ({
            date: inWeek[0].scheduled_date,
            isWeekly: inWeek[0].is_weekly,
            matches: inWeek.sort((a, b) => Number(a.is_bye) - Number(b.is_bye)),
        }))
}

const formatDay = (date: string) =>
    new Date(date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })

interface SchedulePreviewProps {
    preview: Preview
    divisions: Division[]
    players: Player[]
    /** While it's being saved or shuffled */
    isBusy: boolean
    isSaving: boolean
    /** Whether to email the players when it's saved */
    sendEmail: boolean
    onSendEmailChange: (sendEmail: boolean) => void
    onBack: () => void
    onShuffle: () => void
    onSave: () => void
}

/** Every match a new schedule would have, to look over before it's saved. */
export const SchedulePreview: React.FC<SchedulePreviewProps> = ({
    preview: { matches, replaced, emails },
    divisions,
    players,
    isBusy,
    isSaving,
    sendEmail,
    onSendEmailChange,
    onBack,
    onShuffle,
    onSave,
}) => {
    // One without enough players has no matches to show
    const scheduled = divisions.filter((d) => matches.some((m) => m.division_id === d.division_id))
    const empty = divisions.filter((d) => d.active && !scheduled.includes(d))
    const [chosenId, setChosenId] = useState(scheduled[0]?.division_id)
    const weeks = useMemo(
        () => groupByWeek(matches.filter((m) => m.division_id === chosenId)),
        [matches, chosenId],
    )
    const names = useMemo(
        () => new Map(players.map((p) => [p.player_id, `${p.first_name} ${p.last_name}`])),
        [players],
    )
    const total = matches.filter((m) => !m.is_bye).length

    return (
        <>
            {replaced > 0 && (
                <Alert severity="warning">
                    This replaces what&apos;s left of the current schedule: {replaced} unplayed{' '}
                    {replaced === 1 ? 'match' : 'matches'}, counting byes.
                </Alert>
            )}
            {empty.length > 0 && (
                <Alert severity="warning">
                    Not enough players to schedule: {empty.map((d) => d.name).join(', ')}
                </Alert>
            )}
            {scheduled.length > 1 && (
                <TextField
                    fullWidth
                    select
                    label="Division"
                    value={chosenId}
                    onChange={(e) => setChosenId(Number(e.target.value))}
                >
                    {scheduled.map((d) => (
                        <MenuItem key={d.division_id} value={d.division_id}>
                            {d.name}
                        </MenuItem>
                    ))}
                </TextField>
            )}
            <Stack
                aria-label="Matches by week"
                role="region"
                spacing={2}
                // Scrolls by itself, so the buttons stay in view
                sx={{
                    maxHeight: { xs: '30dvh', md: '40dvh' },
                    overflowY: 'auto',
                    p: 2,
                    border: 1,
                    borderColor: 'divider',
                    borderRadius: 4,
                    opacity: isBusy ? 0.5 : 1,
                }}
                tabIndex={0}
            >
                {weeks.map((week, i) => (
                    <div key={week.date}>
                        <Typography component="h3" fontWeight={700}>
                            Week {i + 1}{' '}
                            <Typography color="text.secondary" component="span">
                                {week.isWeekly ? formatWeekRange(week.date) : formatDay(week.date)}
                            </Typography>
                        </Typography>
                        <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
                            {week.matches.map((m) => (
                                <Typography
                                    color={m.is_bye ? 'text.secondary' : undefined}
                                    component="li"
                                    key={m.player1_id}
                                    sx={{ mt: 0.5 }}
                                >
                                    {names.get(m.player1_id)}
                                    {m.is_bye ? ' has a bye' : ` vs ${names.get(m.player2_id!)}`}
                                </Typography>
                            ))}
                        </Box>
                    </div>
                ))}
            </Stack>
            <FormControlLabel
                control={
                    <Switch
                        checked={sendEmail && emails > 0}
                        disabled={isBusy || emails === 0}
                        onChange={(_, checked) => onSendEmailChange(checked)}
                    />
                }
                label={
                    emails === 0
                        ? 'No players to email'
                        : `Email ${emails} ${emails === 1 ? 'player' : 'players'} their schedule`
                }
            />
            <Button disabled={isBusy} size="large" variant="contained" onClick={onSave}>
                {isSaving ? 'Scheduling...' : `Schedule ${total} ${total === 1 ? 'Match' : 'Matches'}`}
            </Button>
            <Box sx={{ display: 'flex', gap: 1, '& > *': { flex: 1, minHeight: 44 } }}>
                <Button disabled={isBusy} variant="outlined" onClick={onBack}>
                    Back
                </Button>
                <Button disabled={isBusy} variant="outlined" onClick={onShuffle}>
                    Shuffle
                </Button>
            </Box>
        </>
    )
}
