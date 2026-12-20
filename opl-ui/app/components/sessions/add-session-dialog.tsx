import {
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControlLabel,
    Switch,
    TextField,
} from '@mui/material'
import { useEffect, useState } from 'react'

import { useCreateSession, useDivisions } from '~/lib/react-query'
import { useSnackbar } from '~/lib/snackbar'
import type { SessionInput } from '~/lib/types'
import { isValidDues } from '~/lib/utils'

import { DivisionPicker } from './division-picker'

const initialFormState: SessionInput = {
    name: '',
    match_time: null,
    dues: 10,
    active: true,
    division_ids: [],
}

interface AddSessionDialogProps {
    open: boolean
    onClose: () => void
}

export const AddSessionDialog: React.FC<AddSessionDialogProps> = ({
    open,
    onClose,
}: AddSessionDialogProps) => {
    const createSession = useCreateSession()
    const { data: divisions } = useDivisions()
    const { showSnackbar } = useSnackbar()
    const [formData, setFormData] = useState<SessionInput>(initialFormState)

    // Every division is in until you choose otherwise
    const [chosenDivisionIds, setChosenDivisionIds] = useState<number[] | null>(null)
    const divisionIds = chosenDivisionIds ?? divisions?.map((d) => d.division_id) ?? []

    useEffect(() => {
        if (open) {
            setFormData(initialFormState)
            setChosenDivisionIds(null)
        }
    }, [open])

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target

        setFormData((prev) => ({ ...prev, [name]: value }))
    }

    const handleSubmit = async () => {
        try {
            await createSession.mutateAsync({
                ...formData,
                dues: Number(formData.dues),
                division_ids: divisionIds,
            })
            showSnackbar('Session created', 'success')
            onClose()
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to create session', 'error')
        }
    }

    return (
        <Dialog fullWidth maxWidth="sm" open={open} onClose={onClose}>
            <DialogTitle>New Session</DialogTitle>
            <DialogContent>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
                    <TextField
                        fullWidth
                        required
                        label="Name"
                        name="name"
                        value={formData.name}
                        onChange={handleInputChange}
                    />
                    <TextField
                        fullWidth
                        error={!isValidDues(formData.dues)}
                        helperText="Whole dollars, per player for each match"
                        label="Dues ($)"
                        name="dues"
                        slotProps={{ htmlInput: { min: 0, step: 1 } }}
                        type="number"
                        value={formData.dues}
                        onChange={handleInputChange}
                    />
                    <DivisionPicker value={divisionIds} onChange={setChosenDivisionIds} />
                    <FormControlLabel
                        control={
                            <Switch
                                checked={formData.match_time !== null}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        match_time: e.target.checked ? '19:00' : null,
                                    }))
                                }
                            />
                        }
                        label="Specific match time"
                    />
                    {formData.match_time !== null && (
                        <TextField
                            fullWidth
                            label="Match Time"
                            name="match_time"
                            slotProps={{ inputLabel: { shrink: true } }}
                            type="time"
                            value={formData.match_time}
                            onChange={handleInputChange}
                        />
                    )}
                </Box>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>Cancel</Button>
                <Button
                    disabled={
                        createSession.isPending ||
                        !formData.name ||
                        !isValidDues(formData.dues)
                    }
                    variant="contained"
                    onClick={handleSubmit}
                >
                    {createSession.isPending ? 'Creating...' : 'Create Session'}
                </Button>
            </DialogActions>
        </Dialog>
    )
}
