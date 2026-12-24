import { Button, TextField } from '@mui/material'
import { useState } from 'react'

import { SheetDialog } from '~/components/common'
import { type DivisionInput, useSnackbar } from '~/lib'
import { useCreateDivision } from '~/lib/react-query'

import { DayField } from './day-field'

/** Render it only while it's open. */
export const AddDivisionDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
    const createDivision = useCreateDivision()
    const { showSnackbar } = useSnackbar()
    const [formData, setFormData] = useState<DivisionInput>({
        name: '',
        day_of_week: null,
        active: true,
    })

    const handleSubmit = async () => {
        try {
            await createDivision.mutateAsync(formData)
            showSnackbar('Division created', 'success')
            onClose()
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to create division', 'error')
        }
    }

    return (
        <SheetDialog title="New Division" onClose={onClose}>
            <TextField
                fullWidth
                required
                label="Name"
                value={formData.name}
                onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
            />
            <DayField
                value={formData.day_of_week}
                onChange={(day_of_week) => setFormData((prev) => ({ ...prev, day_of_week }))}
            />
            <Button
                disabled={createDivision.isPending || !formData.name}
                size="large"
                variant="contained"
                onClick={handleSubmit}
            >
                {createDivision.isPending ? 'Creating...' : 'Create Division'}
            </Button>
            <Button onClick={onClose}>Cancel</Button>
        </SheetDialog>
    )
}
