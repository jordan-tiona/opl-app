import { Button, TextField, Typography } from '@mui/material'
import { useState } from 'react'

import { SheetDialog } from '~/components/common'
import { PAYMENT_NAME_INPUT, type PaymentName, type Player, useSnackbar } from '~/lib'
import { useUpdatePlayer } from '~/lib/react-query'

import { NameForm } from './payment-name-dialog.styles'

interface PaymentNameDialogProps {
    player: Player
    paymentName: PaymentName
    /** Once the name is on their account */
    onSaved: () => void
    onClose: () => void
}

/** Asks for the name a player just paid from, the first time they use that way to pay. */
export const PaymentNameDialog: React.FC<PaymentNameDialogProps> = ({
    player,
    paymentName: { field, label, placeholder },
    onSaved,
    onClose,
}) => {
    const updatePlayer = useUpdatePlayer()
    const { showSnackbar } = useSnackbar()
    const [name, setName] = useState('')

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()

        try {
            await updatePlayer.mutateAsync({ id: player.player_id, data: { [field]: name.trim() } })
            onSaved()
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to save your name', 'error')
        }
    }

    return (
        <SheetDialog title={`What's Your ${label} Name?`} onClose={onClose}>
            <Typography>
                The admin needs it to find your payment. It's saved to Your Account, and other
                players can't see it.
            </Typography>
            <NameForm onSubmit={handleSubmit}>
                <TextField
                    autoFocus
                    label={`${label} Name`}
                    placeholder={placeholder}
                    slotProps={{ htmlInput: PAYMENT_NAME_INPUT }}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                />
                <Button
                    disabled={!name.trim() || updatePlayer.isPending}
                    size="large"
                    type="submit"
                    variant="contained"
                >
                    {updatePlayer.isPending ? 'Saving...' : 'Save and Send'}
                </Button>
                <Button size="large" variant="outlined" onClick={onClose}>
                    Cancel
                </Button>
            </NameForm>
        </SheetDialog>
    )
}
