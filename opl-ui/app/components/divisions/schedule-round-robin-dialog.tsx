import { Button, Checkbox, TextField } from '@mui/material'
import { useState } from 'react'

import { SheetDialog } from '~/components/common'
import {
    describeSchedule,
    type Division,
    getMatchWeek,
    getSuggestedStartDate,
    getSuggestedWeeks,
    isChatOpenForWeekOf,
    isSessionUnderway,
    MAX_SESSION_WEEKS,
    type ScheduleInput,
    type SchedulePreview as Preview,
    useSnackbar,
} from '~/lib'
import {
    useDivisionPlayers,
    usePreviewRoundRobin,
    useScheduleRoundRobin,
    useSessionForfeits,
} from '~/lib/react-query'

import { SchedulePreview } from './schedule-preview'
import { DivisionChoice, DivisionLine, Divisions } from './schedule-round-robin-dialog.styles'

/** One division's line in the dialog: what the chosen length gives its players. */
const DivisionPlan: React.FC<{
    division: Division
    weeks: number
    isUnderway: boolean
    /** Players who are out of the session, so they aren't scheduled */
    forfeited: Set<number>
}> = ({ division, weeks, isUnderway, forfeited }) => {
    const { data } = useDivisionPlayers(division.division_id)
    const players = data?.filter((p) => !forfeited.has(p.player_id))

    return (
        <DivisionLine>
            <strong>{division.name}</strong>
            {players &&
                ` (${players.length} players): ${describeSchedule(players.length, weeks, isUnderway)}`}
        </DivisionLine>
    )
}

/** What happens to the matches around the start date, once there are some. */
const describeStart = (startDate: string): string => {
    const [monday] = getMatchWeek(`${startDate}T00:00:00`)
    const week = monday.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    const stays = `Matches before the week of ${week} stay the same.`

    return isChatOpenForWeekOf(startDate)
        ? `${stays} Players can already chat about that week's matches, so they may have made plans.`
        : stays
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

const formatDate = (date: string) =>
    new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

/** e.g. "Feb 15, 2027 – May 30, 2027, race to 3". The year is there to catch a mistyped one. */
const describePreview = ({ matches }: Preview, race: number): string => {
    const dates = matches.map((m) => m.scheduled_date).sort()

    return `${formatDate(dates[0])} – ${formatDate(dates[dates.length - 1])}, race to ${race}`
}

/** The settings, then a preview of the schedule to save. Render it only while it's open. */
export const ScheduleRoundRobinDialog: React.FC<ScheduleRoundRobinDialogProps> = ({
    onClose,
    sessionId,
    sessionStart,
    sessionEnd,
    divisions,
}) => {
    const scheduleRoundRobin = useScheduleRoundRobin()
    const previewRoundRobin = usePreviewRoundRobin()
    const { data: forfeits } = useSessionForfeits(sessionId)
    const forfeited = new Set(forfeits?.map((f) => f.player_id))
    const { showSnackbar } = useSnackbar()
    const isUnderway = isSessionUnderway(sessionStart)
    const [startDate, setStartDate] = useState(() =>
        getSuggestedStartDate(sessionStart, sessionEnd),
    )
    // Until it's changed, it follows the start date, so the session still ends when it did
    const [chosenWeeks, setChosenWeeks] = useState<number | null>(null)
    const weeks = chosenWeeks ?? getSuggestedWeeks(startDate, sessionStart, sessionEnd)
    const [race, setRace] = useState(3)
    const [preview, setPreview] = useState<Preview | null>(null)
    const [sendEmail, setSendEmail] = useState(true)
    // New players who haven't paid to join
    const [leftOut, setLeftOut] = useState<number[]>([])
    const active = divisions.filter((d) => d.active)
    // The divisions that keep the schedule they have
    const [unticked, setUnticked] = useState<number[]>([])
    const ticked = active.map((d) => d.division_id).filter((id) => !unticked.includes(id))
    const settings: ScheduleInput = {
        session_id: sessionId,
        start_date: `${startDate}T00:00:00`,
        weeks,
        race,
        ...(ticked.length < active.length && { division_ids: ticked }),
    }

    const handlePreview = async (excluded = leftOut) => {
        // Shown right away. It can't be saved before the preview for it is here.
        setLeftOut(excluded)

        try {
            setPreview(
                await previewRoundRobin.mutateAsync({ ...settings, excluded_player_ids: excluded }),
            )
        } catch (err) {
            setLeftOut(leftOut)
            showSnackbar(err instanceof Error ? err.message : 'Failed to preview the schedule', 'error')
        }
    }

    const handleSubmit = async ({ seed, fingerprint, emails }: Preview) => {
        const willEmail = sendEmail && emails > 0

        try {
            const scheduledMatches = await scheduleRoundRobin.mutateAsync({
                ...settings,
                seed,
                fingerprint,
                excluded_player_ids: leftOut,
                send_email: willEmail,
            })

            const total = scheduledMatches.filter((m) => !m.is_bye).length

            showSnackbar(
                `Successfully scheduled ${total} matches${willEmail ? '. The emails are on their way.' : ''}`,
                'success',
            )
            onClose()
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to schedule round robin', 'error')
        }
    }

    if (preview) {
        return (
            <SheetDialog
                maxWidth="sm"
                subtitle={describePreview(preview, race)}
                title="Check the Schedule"
                onClose={onClose}
            >
                <SchedulePreview
                    isBusy={previewRoundRobin.isPending || scheduleRoundRobin.isPending}
                    isSaving={scheduleRoundRobin.isPending}
                    leftOut={leftOut}
                    preview={preview}
                    sendEmail={sendEmail}
                    onBack={() => setPreview(null)}
                    onLeftOutChange={handlePreview}
                    onSave={() => handleSubmit(preview)}
                    onSendEmailChange={setSendEmail}
                    onShuffle={() => handlePreview()}
                />
            </SheetDialog>
        )
    }

    return (
        <SheetDialog title="Schedule Round Robin" onClose={onClose}>
            <TextField
                fullWidth
                required
                helperText={isUnderway && startDate ? describeStart(startDate) : undefined}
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
                slotProps={{ htmlInput: { min: 1, max: MAX_SESSION_WEEKS } }}
                type="number"
                value={weeks}
                onChange={(e) =>
                    setChosenWeeks(
                        Math.min(MAX_SESSION_WEEKS, Math.max(1, parseInt(e.target.value) || 1)),
                    )
                }
            />
            <Divisions aria-label="Divisions to schedule" role="group">
                {active.map((d) => {
                    const plan = (
                        <DivisionPlan
                            division={d}
                            forfeited={forfeited}
                            isUnderway={isUnderway}
                            weeks={weeks}
                        />
                    )

                    return active.length === 1 ? (
                        <div key={d.division_id}>{plan}</div>
                    ) : (
                        <DivisionChoice
                            control={
                                <Checkbox
                                    checked={!unticked.includes(d.division_id)}
                                    onChange={(_, checked) =>
                                        setUnticked((prev) =>
                                            checked
                                                ? prev.filter((id) => id !== d.division_id)
                                                : [...prev, d.division_id],
                                        )
                                    }
                                />
                            }
                            key={d.division_id}
                            label={plan}
                        />
                    )
                })}
            </Divisions>
            <Button
                disabled={
                    previewRoundRobin.isPending ||
                    !startDate ||
                    (active.length > 0 && ticked.length === 0)
                }
                size="large"
                variant="contained"
                onClick={() => handlePreview()}
            >
                {previewRoundRobin.isPending ? 'Loading...' : 'Preview Schedule'}
            </Button>
            <Button onClick={onClose}>Cancel</Button>
        </SheetDialog>
    )
}
