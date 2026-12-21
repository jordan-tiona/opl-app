import {
    Button,
    Checkbox,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControlLabel,
    Typography,
} from '@mui/material'
import { useState } from 'react'

import { LeagueRules } from '~/components/common'
import { DEMO_MODE, needsRulesAgreement, useAuth, useSnackbar } from '~/lib'

/**
 * Asks a player to agree to the league rules before they use the app: the first time they
 * open it, and again whenever the rules change. It can't be closed without agreeing, short of
 * signing out.
 */
export const RulesDialog: React.FC = () => {
    const { user, acceptRules, logout } = useAuth()
    const { showSnackbar } = useSnackbar()
    const [agreed, setAgreed] = useState(false)
    const [saving, setSaving] = useState(false)

    const handleContinue = async () => {
        setSaving(true)

        try {
            await acceptRules()
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to save', 'error')
        } finally {
            setSaving(false)
        }
    }

    return (
        <Dialog
            fullWidth
            aria-labelledby="league-rules-title"
            maxWidth="sm"
            open={!DEMO_MODE && needsRulesAgreement(user)}
        >
            <DialogTitle id="league-rules-title">League Rules</DialogTitle>
            <DialogContent>
                <Typography sx={{ mb: 2 }}>
                    {user?.rules_accepted_at
                        ? 'The league rules have changed. Please read them and agree to continue.'
                        : 'Welcome to CSOPL! Before you start, please read and agree to the league rules.'}
                </Typography>
                <LeagueRules variant="body2" />
                <FormControlLabel
                    control={
                        <Checkbox checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
                    }
                    label="I've read and agree to the league rules"
                    sx={{ mt: 2 }}
                />
            </DialogContent>
            <DialogActions>
                <Button onClick={logout}>Sign Out</Button>
                <Button disabled={!agreed || saving} variant="contained" onClick={handleContinue}>
                    {saving ? 'Saving...' : 'Continue'}
                </Button>
            </DialogActions>
        </Dialog>
    )
}
