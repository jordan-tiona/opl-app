import { Dialog, keyframes, Stack, Typography } from '@mui/material'
import { useId } from 'react'

// Another tap on the ball button can land on what opened over it, so nothing in it reacts at first
const ignoreTaps = keyframes({ 'from, to': { pointerEvents: 'none' } })

/**
 * What comes up over the scoreboard: from the bottom of a phone, or in the middle of a desktop.
 * It's only rendered while it's open, so it doesn't fade out with the next game's text in it.
 */
export const ScoreDialog: React.FC<
    React.PropsWithChildren<{
        title: string
        /** Without it, one of the buttons has to be used */
        onClose?: () => void
    }>
> = ({ title, onClose, children }) => {
    const titleId = useId()

    return (
        <Dialog
            fullWidth
            open
            aria-labelledby={titleId}
            maxWidth="xs"
            slotProps={{
                paper: {
                    sx: {
                        animation: `${ignoreTaps} 0.4s`,
                        m: { xs: 0, md: 4 },
                        width: { xs: '100%', md: undefined },
                        maxWidth: { xs: 560, md: undefined },
                        maxHeight: { xs: '88dvh', md: undefined },
                        borderRadius: { xs: '26px 26px 0 0', md: 6.5 },
                    },
                },
            }}
            sx={{ '& .MuiDialog-container': { alignItems: { xs: 'flex-end', md: 'center' } } }}
            onClose={onClose}
        >
            <Stack
                spacing={1.5}
                sx={{ px: 2.25, pt: 2.75, pb: 'max(20px, env(safe-area-inset-bottom))' }}
            >
                <Typography component="h2" id={titleId} variant="h4">
                    {title}
                </Typography>
                {children}
            </Stack>
        </Dialog>
    )
}
