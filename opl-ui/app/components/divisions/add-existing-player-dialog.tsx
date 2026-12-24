import { Autocomplete, Button, TextField } from '@mui/material'
import { useState } from 'react'

import { SheetDialog } from '~/components/common'
import { PersonAddIcon } from '~/components/icons'
import { type Player, useSnackbar } from '~/lib'
import { useAddPlayerToDivision } from '~/lib/react-query'

interface AddExistingPlayerDialogProps {
    divisionId: number
    /** The ones who aren't in it yet */
    availablePlayers: Player[]
    onClose: () => void
    /** For someone who isn't in the league yet */
    onCreateNewPlayer: () => void
}

/** Render it only while it's open. */
export const AddExistingPlayerDialog: React.FC<AddExistingPlayerDialogProps> = ({
    divisionId,
    availablePlayers,
    onClose,
    onCreateNewPlayer,
}) => {
    const addPlayer = useAddPlayerToDivision()
    const { showSnackbar } = useSnackbar()
    const [player, setPlayer] = useState<Player | null>(null)

    const handleSubmit = async () => {
        try {
            await addPlayer.mutateAsync({ divisionId, playerId: player!.player_id })
            showSnackbar('Player added to division', 'success')
            onClose()
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to add player', 'error')
        }
    }

    return (
        <SheetDialog title="Add Player" onClose={onClose}>
            <Autocomplete
                getOptionKey={(p) => p.player_id}
                getOptionLabel={(p) => `${p.first_name} ${p.last_name}`}
                options={availablePlayers}
                renderInput={(params) => <TextField {...params} fullWidth label="Player" />}
                value={player}
                onChange={(_, value) => setPlayer(value)}
            />
            <Button
                disabled={!player || addPlayer.isPending}
                size="large"
                variant="contained"
                onClick={handleSubmit}
            >
                {addPlayer.isPending ? 'Adding...' : 'Add to Division'}
            </Button>
            <Button
                size="large"
                startIcon={<PersonAddIcon />}
                variant="outlined"
                onClick={onCreateNewPlayer}
            >
                Create New Player
            </Button>
            <Button onClick={onClose}>Cancel</Button>
        </SheetDialog>
    )
}
