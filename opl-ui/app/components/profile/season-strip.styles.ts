import { ButtonBase } from '@mui/material'
import { styled } from '@mui/material/styles'

export const Strip = styled('section')(({ theme }) => ({
    display: 'flex',
    overflow: 'hidden',
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: 16,
    backgroundColor: theme.palette.background.paper,
    // A line between the parts. The second & lets it win over ButtonBase, which has no border.
    '&& > * + *': { borderLeft: `1px solid ${theme.palette.divider}` },
}))

export const Part = styled(ButtonBase)(({ theme }) => ({
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    minWidth: 0,
    padding: theme.spacing(1.5, 1),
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
