import {
    Box,
    Button,
    Chip,
    FormControlLabel,
    MenuItem,
    Stack,
    Switch,
    TextField,
    Typography,
} from '@mui/material'
import { useState } from 'react'

import { AddIcon, SaveIcon } from '~/components/icons'
import { type Division, formatPhone, formatPhoneInput, type Player, useSnackbar } from '~/lib'
import {
    useAddPlayerToDivision,
    useDivisions,
    useRemovePlayerFromDivision,
    useUpdatePlayer,
} from '~/lib/react-query'

const EMAIL_SETTINGS = [
    { name: 'email_notifications', label: 'Email notifications' },
    { name: 'match_reminders', label: 'Match reminders' },
] as const

interface PlayerFormProps {
    player: Player
    /** The ones they're in now */
    divisions: Division[]
    /** After saving or cancelling */
    onDone: () => void
}

/** Edits everything about a player, and which divisions they're in. */
export const PlayerForm: React.FC<PlayerFormProps> = ({ player, divisions, onDone }) => {
    const { showSnackbar } = useSnackbar()
    const { data: allDivisions } = useDivisions()
    const updatePlayer = useUpdatePlayer()
    const addToDivision = useAddPlayerToDivision()
    const removeFromDivision = useRemovePlayerFromDivision()
    // Only what's been changed, so that saving can't undo what changed elsewhere since this opened,
    // such as a rating after a match
    const [changes, setChanges] = useState<Partial<Player>>({})
    const values = { ...player, ...changes }
    const [addingDivision, setAddingDivision] = useState(false)
    const [edits, setEdits] = useState<{ added: number[]; removed: number[] }>({
        added: [],
        removed: [],
    })

    const shown = [
        ...divisions.filter(
            (d) => !edits.removed.includes(d.division_id) && !edits.added.includes(d.division_id),
        ),
        ...(allDivisions ?? []).filter((d) => edits.added.includes(d.division_id)),
    ]
    const available = (allDivisions ?? []).filter(
        (d) => !shown.some((s) => s.division_id === d.division_id),
    )
    const isSaving =
        updatePlayer.isPending || addToDivision.isPending || removeFromDivision.isPending

    const handleChange = ({ target }: React.ChangeEvent<HTMLInputElement>) => {
        const { name } = target
        const value = name === 'phone' ? formatPhoneInput(target) : target.value
        const isNumber = name === 'rating' || name === 'games_played'

        setChanges((prev) => ({
            ...prev,
            [name]: isNumber ? (value ? Number(value) : null) : value,
        }))
    }

    const handleAdd = (id: number) => {
        // One they were only about to be removed from is still saved
        setEdits((prev) =>
            prev.removed.includes(id)
                ? { ...prev, removed: prev.removed.filter((r) => r !== id) }
                : { ...prev, added: [...prev.added, id] },
        )
        setAddingDivision(false)
    }

    // Only a saved division has to be removed
    const handleRemove = (id: number) =>
        setEdits((prev) =>
            prev.added.includes(id)
                ? { ...prev, added: prev.added.filter((a) => a !== id) }
                : { ...prev, removed: [...prev.removed, id] },
        )

    const handleSave = async () => {
        const playerId = player.player_id
        const names = (Object.keys(changes) as (keyof Player)[]).filter(
            (name) => changes[name] !== player[name],
        )

        try {
            if (names.length > 0) {
                await updatePlayer.mutateAsync({
                    id: playerId,
                    data: Object.fromEntries(names.map((name) => [name, changes[name]])),
                })
            }

            // One at a time, forgetting each once it's saved, so that saving again after an error
            // only sends the rest
            for (const divisionId of edits.added) {
                await addToDivision.mutateAsync({ divisionId, playerId })
                setEdits((prev) => ({
                    ...prev,
                    added: prev.added.filter((id) => id !== divisionId),
                }))
            }

            for (const divisionId of edits.removed) {
                await removeFromDivision.mutateAsync({ divisionId, playerId })
                setEdits((prev) => ({
                    ...prev,
                    removed: prev.removed.filter((id) => id !== divisionId),
                }))
            }
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to save the player', 'error')

            return
        }

        onDone()
    }

    const renderField = (
        name: 'first_name' | 'last_name' | 'email' | 'phone' | 'rating' | 'games_played',
        label: string,
        type?: string,
    ) => (
        <TextField
            fullWidth
            label={label}
            name={name}
            type={type}
            value={name === 'phone' ? formatPhone(values.phone) : (values[name] ?? '')}
            onChange={handleChange}
        />
    )

    return (
        <Stack spacing={2.5}>
            <Box
                sx={{
                    display: 'grid',
                    gap: 2,
                    gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                }}
            >
                {renderField('first_name', 'First Name')}
                {renderField('last_name', 'Last Name')}
                {renderField('email', 'Email', 'email')}
                {renderField('phone', 'Phone', 'tel')}
                {renderField('rating', 'Rating', 'number')}
                {renderField('games_played', 'Games Played', 'number')}
            </Box>

            <Stack>
                {EMAIL_SETTINGS.map(({ name, label }) => (
                    <FormControlLabel
                        control={
                            <Switch
                                checked={values[name]}
                                onChange={(_, checked) =>
                                    setChanges((prev) => ({ ...prev, [name]: checked }))
                                }
                            />
                        }
                        key={name}
                        label={label}
                        sx={{ minHeight: 44 }}
                    />
                ))}
            </Stack>

            <div>
                <Typography fontWeight={700} sx={{ mb: 1 }}>
                    Divisions
                </Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
                    {shown.map((d) => (
                        <Chip
                            key={d.division_id}
                            label={d.name}
                            sx={{ height: 40, borderRadius: 3 }}
                            onDelete={() => handleRemove(d.division_id)}
                        />
                    ))}
                    {!addingDivision && available.length > 0 && (
                        <Button
                            startIcon={<AddIcon />}
                            sx={{ minHeight: 40 }}
                            variant="outlined"
                            onClick={() => setAddingDivision(true)}
                        >
                            Add to a Division
                        </Button>
                    )}
                    {addingDivision && (
                        <TextField
                            autoFocus
                            select
                            label="Division"
                            size="small"
                            sx={{ minWidth: 200 }}
                            value=""
                            onChange={(e) => handleAdd(Number(e.target.value))}
                        >
                            {available.map((d) => (
                                <MenuItem key={d.division_id} value={d.division_id}>
                                    {d.name}
                                </MenuItem>
                            ))}
                        </TextField>
                    )}
                </Box>
            </div>

            <Box sx={{ display: 'flex', gap: 1, '& > *': { minHeight: 48 } }}>
                <Button
                    disabled={isSaving}
                    startIcon={<SaveIcon />}
                    variant="contained"
                    onClick={handleSave}
                >
                    {isSaving ? 'Saving...' : 'Save'}
                </Button>
                <Button onClick={onDone}>Cancel</Button>
            </Box>
        </Stack>
    )
}
