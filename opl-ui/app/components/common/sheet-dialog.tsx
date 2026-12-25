import { type Breakpoint, Dialog, Stack, type SxProps, type Theme, Typography } from '@mui/material'
import { useId } from 'react'

/** Clear of the bar at the bottom of a phone's screen */
export const SHEET_PADDING_BOTTOM = 'max(20px, env(safe-area-inset-bottom))'

/**
 * A dialog that comes up from the bottom of a phone, or in the middle of a desktop. Render it only
 * while it's open, so it doesn't fade out with something else's text in it.
 */
export const SheetDialog: React.FC<
    React.PropsWithChildren<{
        title: string
        /** Under the title */
        subtitle?: React.ReactNode
        /** On a desktop */
        maxWidth?: Breakpoint
        /** For the sheet itself */
        sx?: SxProps<Theme>
        /** Without it, one of the buttons has to be used */
        onClose?: () => void
    }>
> = ({ title, subtitle, maxWidth = 'xs', sx = [], onClose, children }) => {
    const titleId = useId()

    return (
        <Dialog
            fullWidth
            open
            aria-labelledby={titleId}
            maxWidth={maxWidth}
            slotProps={{
                paper: {
                    sx: [
                        {
                            m: { xs: 0, md: 4 },
                            width: { xs: '100%', md: undefined },
                            maxWidth: { xs: 560, md: undefined },
                            maxHeight: { xs: '88dvh', md: undefined },
                            borderRadius: { xs: '26px 26px 0 0', md: 6.5 },
                        },
                        ...(Array.isArray(sx) ? sx : [sx]),
                    ],
                },
            }}
            sx={{ '& .MuiDialog-container': { alignItems: { xs: 'flex-end', md: 'center' } } }}
            onClose={onClose}
        >
            <Stack
                spacing={1.5}
                sx={{ px: 2.25, pt: 2.75, pb: SHEET_PADDING_BOTTOM }}
            >
                <div>
                    <Typography component="h2" id={titleId} variant="h4">
                        {title}
                    </Typography>
                    {subtitle && (
                        <Typography color="text.secondary" sx={{ mt: 0.5 }}>
                            {subtitle}
                        </Typography>
                    )}
                </div>
                {children}
            </Stack>
        </Dialog>
    )
}
