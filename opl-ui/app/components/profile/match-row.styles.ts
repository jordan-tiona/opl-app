import { ButtonBase } from '@mui/material'
import { styled, type Theme } from '@mui/material/styles'

/** The current week's match has a gold outline */
export const MatchCard = styled('li')<{ current: boolean }>(({ theme, current }) => ({
    overflow: 'hidden',
    border: `1px solid ${current ? theme.palette.primary.main : theme.palette.divider}`,
    borderRadius: 16,
    backgroundColor: theme.palette.background.paper,
}))

const row = (theme: Theme) =>
    ({
        display: 'flex',
        alignItems: 'center',
        gap: theme.spacing(1.5),
        width: '100%',
        minHeight: 68,
        padding: theme.spacing(1, 1.25, 1, 1.75),
        textAlign: 'left',
    }) as const

export const Row = styled('div')(({ theme }) => row(theme))

/** A row that opens */
export const RowButton = styled(ButtonBase)(({ theme }) => ({
    ...row(theme),
    '&:hover': { backgroundColor: theme.palette.background.raised },
    // The card would cut off an outline around it
    '&.Mui-focusVisible': { outlineOffset: -3 },
}))

export const Week = styled('span')(({ theme }) => ({
    ...theme.typography.h5,
    flexShrink: 0,
    minWidth: 56,
    color: theme.palette.text.secondary,
    fontSize: '1.05rem',
    textTransform: 'none',
}))

export const MatchText = styled('span')({
    flexGrow: 1,
    minWidth: 0,
})

export const MatchTitle = styled('span')(({ theme }) => ({
    ...theme.typography.body1,
    display: 'block',
    fontWeight: 700,
    overflowWrap: 'anywhere',
}))

export const MatchDetail = styled('span')(({ theme }) => ({
    ...theme.typography.body2,
    display: 'block',
    color: theme.palette.text.secondary,
}))

export const BelowRow = styled('div')(({ theme }) => ({
    padding: theme.spacing(0.5, 1.75, 1.75),
}))

/** Shown once the row is open */
export const More = styled('div')(({ theme }) => ({
    padding: theme.spacing(1, 1.75, 1.75),
    borderTop: `1px solid ${theme.palette.divider}`,
}))
