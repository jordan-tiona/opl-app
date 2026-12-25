import { Alert, Button, FormControlLabel, MenuItem, Switch, TextField } from '@mui/material'
import { useMemo, useState } from 'react'

import { formatWeekRange, type PreviewMatch, type SchedulePreview as Preview } from '~/lib'

import {
    Buttons,
    OtherButtons,
    WeekDates,
    WeekHeading,
    WeekMatch,
    WeekMatches,
    Weeks,
} from './schedule-preview.styles'
import { UnpaidPlayers } from './unpaid-players'

interface Week {
    number: number
    /** The first of its matches' dates */
    date: string
    isWeekly: boolean
    matches: PreviewMatch[]
}

/** The matches by week, first week first, with the bye last in each. */
const groupByWeek = (matches: PreviewMatch[]): Week[] => {
    const weeks = new Map<number, PreviewMatch[]>()

    for (const match of matches) {
        weeks.set(match.week, [...(weeks.get(match.week) ?? []), match])
    }

    return [...weeks.entries()]
        .sort(([a], [b]) => a - b)
        .map(([number, inWeek]) => ({
            number,
            date: inWeek[0].scheduled_date,
            isWeekly: inWeek[0].is_weekly,
            matches: inWeek.sort((a, b) => Number(a.is_bye) - Number(b.is_bye)),
        }))
}

const formatDay = (date: string) =>
    new Date(date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })

interface SchedulePreviewProps {
    preview: Preview
    /** While it's being saved or shuffled */
    isBusy: boolean
    isSaving: boolean
    /** Whether to email the players when it's saved */
    sendEmail: boolean
    onSendEmailChange: (sendEmail: boolean) => void
    /** The players left out because they haven't paid to join */
    leftOut: number[]
    onLeftOutChange: (playerIds: number[]) => void
    onBack: () => void
    onShuffle: () => void
    onSave: () => void
}

/** Every match a new schedule would have, to look over before it's saved. */
export const SchedulePreview: React.FC<SchedulePreviewProps> = ({
    preview: { divisions, matches, replaced, emails, unpaid },
    isBusy,
    isSaving,
    sendEmail,
    onSendEmailChange,
    leftOut,
    onLeftOutChange,
    onBack,
    onShuffle,
    onSave,
}) => {
    // One without enough players has no matches to show
    const scheduled = divisions.filter((d) => matches.some((m) => m.division_id === d.division_id))
    const empty = divisions.filter((d) => !scheduled.includes(d))
    const [pickedId, setPickedId] = useState<number | null>(null)
    // Shuffling can leave the picked one without matches, if its players changed
    const chosenId = (scheduled.find((d) => d.division_id === pickedId) ?? scheduled[0]).division_id
    const weeks = useMemo(
        () => groupByWeek(matches.filter((m) => m.division_id === chosenId)),
        [matches, chosenId],
    )
    const total = matches.filter((m) => !m.is_bye).length

    return (
        <>
            {replaced > 0 && (
                <Alert severity="warning">
                    This replaces {replaced} unplayed {replaced === 1 ? 'match' : 'matches'}, counting
                    byes.
                </Alert>
            )}
            {empty.length > 0 && (
                <Alert severity="warning">
                    Not enough players to schedule: {empty.map((d) => d.name).join(', ')}
                </Alert>
            )}
            {unpaid.length > 0 && (
                <UnpaidPlayers
                    disabled={isBusy}
                    leftOut={leftOut}
                    players={unpaid}
                    onChange={onLeftOutChange}
                />
            )}
            {scheduled.length > 1 && (
                <TextField
                    fullWidth
                    select
                    label="Division"
                    value={chosenId}
                    onChange={(e) => setPickedId(Number(e.target.value))}
                >
                    {scheduled.map((d) => (
                        <MenuItem key={d.division_id} value={d.division_id}>
                            {d.name}
                        </MenuItem>
                    ))}
                </TextField>
            )}
            <Weeks aria-label="Matches by week" isBusy={isBusy} role="region" tabIndex={0}>
                {weeks.map((week) => (
                    <div key={week.number}>
                        <WeekHeading>
                            Week {week.number}{' '}
                            <WeekDates>
                                {week.isWeekly ? formatWeekRange(week.date) : formatDay(week.date)}
                            </WeekDates>
                        </WeekHeading>
                        <WeekMatches>
                            {week.matches.map((m) => (
                                <WeekMatch isBye={m.is_bye} key={m.player1_id}>
                                    {m.player1_name}
                                    {m.is_bye ? ' has a bye' : ` vs ${m.player2_name}`}
                                </WeekMatch>
                            ))}
                        </WeekMatches>
                    </div>
                ))}
            </Weeks>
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
            <Buttons>
                <Button disabled={isBusy} size="large" variant="contained" onClick={onSave}>
                    {isSaving ? 'Scheduling...' : `Schedule ${total} ${total === 1 ? 'Match' : 'Matches'}`}
                </Button>
                <OtherButtons>
                    <Button disabled={isBusy} variant="outlined" onClick={onBack}>
                        Back
                    </Button>
                    <Button disabled={isBusy} variant="outlined" onClick={onShuffle}>
                        Shuffle
                    </Button>
                </OtherButtons>
            </Buttons>
        </>
    )
}
