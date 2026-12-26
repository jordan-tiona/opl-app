import { Button } from '@mui/material'

import { ScoreDialog } from './score-dialog'
import { LagButtons } from './score-entry.styles'

interface LagDialogProps {
    /** Their first name */
    opponent: string
    /** Player 1 is the one holding the phone */
    onPick: (player: 1 | 2) => void
    /** For a match that's already been played, or when it's only being changed */
    onSkip: () => void
    isChanging: boolean
}

/** Asks who breaks first, so the scoreboard can show whose break it is in every game. */
export const LagDialog: React.FC<LagDialogProps> = ({ opponent, onPick, onSkip, isChanging }) => (
    <ScoreDialog
        subtitle="Lag or flip for the break. Alternating breaks. Rack your own."
        title="Who won the lag?"
        onClose={isChanging ? onSkip : undefined}
    >
        <LagButtons>
            <Button color="primary" size="hero" variant="contained" onClick={() => onPick(1)}>
                You
            </Button>
            <Button color="info" size="hero" variant="contained" onClick={() => onPick(2)}>
                {opponent}
            </Button>
        </LagButtons>
        <Button size="large" variant="outlined" onClick={onSkip}>
            {isChanging ? 'Cancel' : 'Skip'}
        </Button>
    </ScoreDialog>
)
