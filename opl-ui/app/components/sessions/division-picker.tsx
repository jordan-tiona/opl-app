import {
    Checkbox,
    FormControl,
    FormControlLabel,
    FormGroup,
    FormHelperText,
    FormLabel,
} from '@mui/material'

import { useDivisions } from '~/lib/react-query'

interface DivisionPickerProps {
    value: number[]
    onChange: (divisionIds: number[]) => void
    helperText?: string
}

/** Chooses which divisions play in a session. */
export const DivisionPicker: React.FC<DivisionPickerProps> = ({ value, onChange, helperText }) => {
    const { data: divisions } = useDivisions()

    return (
        <FormControl component="fieldset" variant="standard">
            <FormLabel component="legend" sx={{ '&.Mui-focused': { color: 'text.secondary' } }}>
                Divisions
            </FormLabel>
            <FormGroup row>
                {divisions?.map(({ division_id, name }) => (
                    <FormControlLabel
                        control={
                            <Checkbox
                                checked={value.includes(division_id)}
                                onChange={(e) =>
                                    onChange(
                                        e.target.checked
                                            ? [...value, division_id]
                                            : value.filter((id) => id !== division_id),
                                    )
                                }
                            />
                        }
                        key={division_id}
                        label={name}
                    />
                ))}
            </FormGroup>
            <FormHelperText sx={{ mx: 0 }}>
                {divisions?.length === 0
                    ? 'There are no divisions yet. You can choose them later on the session page.'
                    : helperText}
            </FormHelperText>
        </FormControl>
    )
}
