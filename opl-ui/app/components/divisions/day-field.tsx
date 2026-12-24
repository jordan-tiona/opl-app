import { MenuItem, TextField } from '@mui/material'

export const DAYS_OF_WEEK = [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
]

const FLEXIBLE = 'flexible'

/** The day a division plays on, or none if its players choose. */
export const DayField: React.FC<{
    value: number | null
    onChange: (day: number | null) => void
}> = ({ value, onChange }) => (
    <TextField
        fullWidth
        select
        label="Day of Week"
        value={value ?? FLEXIBLE}
        onChange={(e) => onChange(e.target.value === FLEXIBLE ? null : Number(e.target.value))}
    >
        <MenuItem value={FLEXIBLE}>No specific day (flexible)</MenuItem>
        {DAYS_OF_WEEK.map((day, index) => (
            <MenuItem key={day} value={index}>
                {day}
            </MenuItem>
        ))}
    </TextField>
)
