import { FormControlLabel, Switch, TextField } from '@mui/material'

import { isValidDues, type Session } from '~/lib'

import { DivisionPicker } from './division-picker'

export type SessionValues = Pick<Session, 'name' | 'match_time' | 'division_ids'> & {
    /** Empty while it's being typed */
    dues: number | ''
}

/** What's asked for a new session, and can be changed later. */
export const SessionFields: React.FC<{
    values: SessionValues
    divisionsHelperText?: string
    onChange: (changes: Partial<SessionValues>) => void
}> = ({ values, divisionsHelperText, onChange }) => (
    <>
        <TextField
            fullWidth
            required
            label="Name"
            value={values.name}
            onChange={(e) => onChange({ name: e.target.value })}
        />
        <TextField
            fullWidth
            error={!isValidDues(values.dues)}
            helperText="Whole dollars, per player for each match"
            label="Dues ($)"
            slotProps={{ htmlInput: { min: 0, step: 1 } }}
            type="number"
            value={values.dues}
            onChange={({ target: { value } }) =>
                onChange({ dues: value === '' ? '' : Number(value) })
            }
        />
        <DivisionPicker
            helperText={divisionsHelperText}
            value={values.division_ids}
            onChange={(division_ids) => onChange({ division_ids })}
        />
        <div>
            <FormControlLabel
                control={
                    <Switch
                        checked={values.match_time !== null}
                        onChange={(_, checked) => onChange({ match_time: checked ? '19:00' : null })}
                    />
                }
                label="Specific match time"
            />
        </div>
        {values.match_time !== null && (
            <TextField
                fullWidth
                label="Match Time"
                slotProps={{ inputLabel: { shrink: true } }}
                type="time"
                value={values.match_time}
                onChange={(e) => onChange({ match_time: e.target.value })}
            />
        )}
    </>
)
