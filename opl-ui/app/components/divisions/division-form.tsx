import { Button, Checkbox, FormControlLabel, Stack, TextField } from '@mui/material'
import { useState } from 'react'

import { SaveIcon } from '~/components/icons'
import { type Division, hasEdits, useSnackbar } from '~/lib'
import { useUpdateDivision } from '~/lib/react-query'

import { DayField } from './day-field'

export type DivisionEdits = Partial<Pick<Division, 'name' | 'day_of_week'>>

/** A division's name and day. The page holds the edits, so they're kept when it changes tabs. */
export const DivisionForm: React.FC<{
    division: Division
    edits: DivisionEdits
    onEdit: (edits: DivisionEdits) => void
}> = ({ division, edits, onEdit }) => {
    const updateDivision = useUpdateDivision()
    const { showSnackbar } = useSnackbar()
    const [updateMatches, setUpdateMatches] = useState(false)
    const values = { ...division, ...edits }
    const dayChanged = values.day_of_week !== division.day_of_week

    const handleSave = async () => {
        try {
            await updateDivision.mutateAsync({
                id: division.division_id,
                data: {
                    name: values.name,
                    day_of_week: values.day_of_week,
                    active: values.active,
                    update_existing_matches: dayChanged && updateMatches,
                },
            })
            setUpdateMatches(false)
            showSnackbar('Division updated', 'success')
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to update division', 'error')
        }
    }

    return (
        <Stack spacing={2}>
            <TextField
                fullWidth
                label="Name"
                value={values.name}
                onChange={(e) => onEdit({ name: e.target.value })}
            />
            <DayField
                value={values.day_of_week}
                onChange={(day_of_week) => onEdit({ day_of_week })}
            />
            {dayChanged && (
                <div>
                    <FormControlLabel
                        control={
                            <Checkbox
                                checked={updateMatches}
                                onChange={(_, checked) => setUpdateMatches(checked)}
                            />
                        }
                        label="Also change the matches that are already scheduled"
                    />
                </div>
            )}
            <Button
                disabled={!hasEdits(division, edits) || !values.name || updateDivision.isPending}
                startIcon={<SaveIcon />}
                sx={{ alignSelf: 'flex-start', minHeight: 48 }}
                variant="contained"
                onClick={handleSave}
            >
                {updateDivision.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
        </Stack>
    )
}
