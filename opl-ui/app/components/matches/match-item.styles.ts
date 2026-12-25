import { ButtonBase, Stack } from '@mui/material'
import { styled } from '@mui/material/styles'

export const MatchButton = styled(ButtonBase)(({ theme }) => ({
    display: 'flex',
    gap: theme.spacing(1.5),
    width: '100%',
    minHeight: 72,
    padding: theme.spacing(1.5, 2),
    textAlign: 'left',
    '&:hover': { backgroundColor: theme.palette.background.raised },
    // The card would cut off an outline around it
    '&.Mui-focusVisible': { outlineOffset: -3 },
    [theme.breakpoints.up('md')]: { padding: theme.spacing(1.5, 2.5) },
}))

/** The status is under the text on a phone, and at the right on a desktop */
export const MatchSummary = styled('span')(({ theme }) => ({
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    gap: theme.spacing(0.75),
    minWidth: 0,
    [theme.breakpoints.up('md')]: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing(2),
    },
}))

export const MatchText = styled('span')({
    flexGrow: 1,
    minWidth: 0,
})

export const PlayerNames = styled('span')(({ theme }) => ({
    ...theme.typography.body1,
    display: 'block',
    fontSize: '1.1rem',
    fontWeight: 600,
}))

export const MatchChips = styled('span')(({ theme }) => ({
    display: 'flex',
    flexShrink: 0,
    gap: theme.spacing(0.75),
}))

/** Everything about the match, once it's open */
export const OpenMatch = styled(Stack)(({ theme }) => ({
    padding: theme.spacing(2.5, 2),
    borderTop: `1px solid ${theme.palette.divider}`,
    [theme.breakpoints.up('md')]: { padding: theme.spacing(2.5) },
}))
