import { ButtonBase } from '@mui/material'
import { styled, type Theme } from '@mui/material/styles'

export const Strip = styled('section')(({ theme }) => ({
    display: 'flex',
    overflow: 'hidden',
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: 16,
    backgroundColor: theme.palette.background.paper,
    // A line between the parts
    '& > * + *': { borderLeft: `1px solid ${theme.palette.divider}` },
}))

const part = (theme: Theme) =>
    ({
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        flex: 1,
        minWidth: 0,
        padding: theme.spacing(1.5, 1),
    }) as const

export const Part = styled('div')(({ theme }) => part(theme))

/** A part that opens another page */
export const PartButton = styled(ButtonBase)(({ theme }) => ({
    ...part(theme),
    '&:hover': { backgroundColor: theme.palette.background.raised },
    // The strip would cut off an outline around it
    '&.Mui-focusVisible': { outlineOffset: -3 },
})) as typeof ButtonBase

export const Value = styled('span')(({ theme }) => ({
    ...theme.typography.h3,
    lineHeight: 1,
    textTransform: 'none',
}))

export const Label = styled('span')(({ theme }) => ({
    ...theme.typography.body2,
    display: 'inline-flex',
    alignItems: 'center',
    color: theme.palette.text.secondary,
}))
