import { Box, Button, FormControlLabel, Stack, Switch, TextField, Typography } from '@mui/material'
import { useState } from 'react'

import { formatPhone, formatPhoneInput, LEAGUE_PHONE, type Player, useSnackbar } from '~/lib'
import { useUpdatePlayer } from '~/lib/react-query'

const EMAILS = [
    {
        field: 'match_reminders',
        label: 'Match reminders',
        text: 'Your upcoming match.',
    },
    {
        field: 'email_notifications',
        label: 'Email notifications',
        text: "Your session schedule, unread messages from your opponent, scores that don't match, and league announcements.",
    },
] as const

const PAYMENT_NAMES = [
    { field: 'cashapp_name', label: 'Cash App', placeholder: '$yourname' },
    { field: 'venmo_name', label: 'Venmo', placeholder: '@your-name' },
    { field: 'zelle_name', label: 'Zelle', placeholder: 'The name on your bank account' },
] as const

/** The details, payment names and email settings a player can change themselves. */
export const AccountForm: React.FC<{ player: Player }> = ({ player }) => {
    const updatePlayer = useUpdatePlayer()
    const { showSnackbar } = useSnackbar()
    const [changes, setChanges] = useState<Partial<Player>>({})
    const form = { ...player, ...changes }
    const changed = (Object.keys(changes) as (keyof Player)[]).some((k) => changes[k] !== player[k])
    const change = (next: Partial<Player>) => setChanges((prev) => ({ ...prev, ...next }))

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()

        try {
            await updatePlayer.mutateAsync({ id: player.player_id, data: changes })
            showSnackbar('Changes saved', 'success')
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to save your changes', 'error')
        }
    }

    return (
        <Stack component="form" spacing={2.5} sx={{ maxWidth: 520 }} onSubmit={handleSubmit}>
            <Box sx={{ display: 'grid', gridTemplateColumns: { sm: '1fr 1fr' }, gap: 2.5 }}>
                <TextField
                    required
                    autoComplete="given-name"
                    label="First Name"
                    value={form.first_name}
                    onChange={(e) => change({ first_name: e.target.value })}
                />
                <TextField
                    required
                    autoComplete="family-name"
                    label="Last Name"
                    value={form.last_name}
                    onChange={(e) => change({ last_name: e.target.value })}
                />
            </Box>
            <TextField
                autoComplete="tel"
                label="Phone"
                type="tel"
                value={formatPhone(form.phone)}
                onChange={(e) => change({ phone: formatPhoneInput(e) })}
            />
            <div>
                <Typography fontWeight={600}>{player.email}</Typography>
                <Typography color="text.secondary" variant="body2">
                    The Google account you sign in with. To change it, text the league at{' '}
                    <Box component="span" sx={{ whiteSpace: 'nowrap' }}>
                        {LEAGUE_PHONE}
                    </Box>
                    .
                </Typography>
            </div>

            <Stack spacing={2}>
                <div>
                    <Typography component="h2" variant="h6">
                        Payment Names
                    </Typography>
                    <Typography color="text.secondary" variant="body2">
                        Fill in the ones you pay dues with, so the admin knows a payment is yours.
                        Other players can't see them.
                    </Typography>
                </div>
                {PAYMENT_NAMES.map(({ field, label, placeholder }) => (
                    <TextField
                        key={field}
                        label={label}
                        placeholder={placeholder}
                        slotProps={{ htmlInput: { maxLength: 100, autoCapitalize: 'none' } }}
                        value={form[field] ?? ''}
                        onChange={(e) => change({ [field]: e.target.value })}
                    />
                ))}
            </Stack>

            <div>
                <Typography component="h2" sx={{ mb: 1 }} variant="h6">
                    Emails
                </Typography>
                {EMAILS.map(({ field, label, text }) => (
                    <FormControlLabel
                        control={
                            <Switch
                                checked={form[field] ?? false}
                                slotProps={{ input: { 'aria-label': label, role: 'switch' } }}
                                onChange={(_, checked) => change({ [field]: checked })}
                            />
                        }
                        key={field}
                        label={
                            <>
                                <Typography fontWeight={600}>{label}</Typography>
                                <Typography color="text.secondary" variant="body2">
                                    {text}
                                </Typography>
                            </>
                        }
                        labelPlacement="start"
                        sx={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            gap: 2,
                            mx: 0,
                            py: 1.5,
                            borderTop: 1,
                            borderColor: 'divider',
                        }}
                    />
                ))}
            </div>
            <Button
                disabled={!changed || updatePlayer.isPending}
                size="large"
                type="submit"
                variant="contained"
            >
                {updatePlayer.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
        </Stack>
    )
}
