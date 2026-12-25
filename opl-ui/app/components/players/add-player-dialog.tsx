import { Box, Button, TextField } from '@mui/material'
import { useState } from 'react'

import { SheetDialog } from '~/components/common'
import { type PlayerInput, useSnackbar } from '~/lib'
import { useAddPlayerToDivision, useCreatePlayer } from '~/lib/react-query'

const initialFormState: PlayerInput = {
    first_name: '',
    last_name: '',
    rating: 600,
    games_played: 0,
    phone: '',
    email: '',
    email_notifications: true,
    match_reminders: true,
}

interface AddPlayerDialogProps {
    onClose: () => void
    /** Puts the new player in this division */
    divisionId?: number
}

/** Render it only while it's open. */
export const AddPlayerDialog: React.FC<AddPlayerDialogProps> = ({ onClose, divisionId }) => {
    const createPlayer = useCreatePlayer()
    const addPlayerToDivision = useAddPlayerToDivision()
    const { showSnackbar } = useSnackbar()

    const [formData, setFormData] = useState<PlayerInput>(initialFormState)

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target

        setFormData((prev) => ({
            ...prev,
            [name]: name === 'rating' ? (value ? Number(value) : null) : value,
        }))
    }

    const handleSubmit = async () => {
        try {
            const player = await createPlayer.mutateAsync(formData)

            if (divisionId && player.player_id) {
                await addPlayerToDivision.mutateAsync({
                    divisionId,
                    playerId: player.player_id,
                })
            }

            showSnackbar('Player created', 'success')
            onClose()
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to create player', 'error')
        }
    }

    const isSaving = createPlayer.isPending || addPlayerToDivision.isPending

    return (
        <SheetDialog title="Add New Player" onClose={onClose}>
            <Box sx={{ display: 'flex', gap: 2 }}>
                        <TextField
                            fullWidth
                            required
                            label="First Name"
                            name="first_name"
                            value={formData.first_name}
                            onChange={handleInputChange}
                        />
                        <TextField
                            fullWidth
                            required
                            label="Last Name"
                            name="last_name"
                            value={formData.last_name}
                            onChange={handleInputChange}
                        />
                    </Box>
                    <TextField
                        fullWidth
                        required
                        label="Email"
                        name="email"
                        type="email"
                        value={formData.email}
                        onChange={handleInputChange}
                    />
                    <TextField
                        fullWidth
                        required
                        label="Phone"
                        name="phone"
                        value={formData.phone}
                        onChange={handleInputChange}
                    />
                    <TextField
                        fullWidth
                        label="Starting Rating"
                        name="rating"
                        type="number"
                        value={formData.rating}
                        onChange={handleInputChange}
                    />
            <Button
                disabled={isSaving || !formData.first_name || !formData.last_name}
                size="large"
                variant="contained"
                onClick={handleSubmit}
            >
                {isSaving ? 'Creating...' : 'Create Player'}
            </Button>
            <Button onClick={onClose}>Cancel</Button>
        </SheetDialog>
    )
}
