import { Box, Button, FormControlLabel, Switch, TextField } from '@mui/material'
import { useState } from 'react'

import { SheetDialog } from '~/components/common'
import { formatPhoneInput, type PlayerInput, useSnackbar } from '~/lib'
import { useAddPlayerToDivision, useCreatePlayer, useWelcomePlayer } from '~/lib/react-query'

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
    const welcomePlayer = useWelcomePlayer()
    const { showSnackbar } = useSnackbar()

    const [formData, setFormData] = useState<PlayerInput>(initialFormState)
    const [sendWelcome, setSendWelcome] = useState(true)
    const willWelcome = sendWelcome && !!formData.email?.trim()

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

            // The player is saved by now, so a failed email doesn't keep the form open
            const problem =
                willWelcome && player.player_id
                    ? await welcomePlayer.mutateAsync(player.player_id).then(
                          () => null,
                          (err: Error) => err.message,
                      )
                    : null

            if (problem) {
                showSnackbar(`Player created, but the welcome email wasn't sent: ${problem}`, 'error')
            } else {
                showSnackbar(
                    willWelcome ? 'Player created and welcome email sent' : 'Player created',
                    'success',
                )
            }

            onClose()
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to create player', 'error')
        }
    }

    const isSaving = createPlayer.isPending || addPlayerToDivision.isPending || welcomePlayer.isPending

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
                        type="tel"
                        value={formData.phone}
                        onChange={(e) => {
                            const phone = formatPhoneInput(e.target)

                            setFormData((prev) => ({ ...prev, phone }))
                        }}
                    />
                    <TextField
                        fullWidth
                        label="Starting Rating"
                        name="rating"
                        type="number"
                        value={formData.rating}
                        onChange={handleInputChange}
                    />
                    <FormControlLabel
                        control={
                            <Switch
                                checked={willWelcome}
                                disabled={!formData.email?.trim()}
                                onChange={(_, checked) => setSendWelcome(checked)}
                            />
                        }
                        label="Send them a welcome email"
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
