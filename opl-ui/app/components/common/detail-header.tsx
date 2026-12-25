import { Box, Button, Typography } from '@mui/material'

import { DeleteIcon } from '~/components/icons'

import { BackButton } from './back-button'

/** The top of a page about one thing: the way back, its name, and Delete for those who can. */
export const DetailHeader: React.FC<{
    title: string
    subtitle: string
    /** Where the back button goes when the page was opened directly */
    fallback: string
    /** What a screen reader calls the Delete button, e.g. "Delete division" */
    deleteLabel: string
    onDelete?: () => void
}> = ({ title, subtitle, fallback, deleteLabel, onDelete }) => (
    <>
        <BackButton fallback={fallback} />
        <Box
            sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 2,
                mb: 2.5,
            }}
        >
            <Box sx={{ minWidth: 0 }}>
                <Typography component="h1" sx={{ overflowWrap: 'anywhere' }} variant="h4">
                    {title}
                </Typography>
                <Typography color="text.secondary">{subtitle}</Typography>
            </Box>
            {onDelete && (
                <Button
                    aria-label={deleteLabel}
                    color="error"
                    startIcon={<DeleteIcon />}
                    sx={{ minHeight: 44, flexShrink: 0 }}
                    variant="outlined"
                    onClick={onDelete}
                >
                    Delete
                </Button>
            )}
        </Box>
    </>
)

/** The settings of a thing next to what's in it, or above it on smaller screens. */
export const detailGridSx = {
    display: 'grid',
    alignItems: 'start',
    gap: 2.5,
    gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 5fr) minmax(0, 7fr)' },
} as const
