import { FormControlLabel } from '@mui/material'
import { styled } from '@mui/material/styles'

/** A choice as wide as the dialog, with an edge that shows when it's picked. */
export const DialogOption = styled(FormControlLabel)(({ theme }) => ({
    margin: 0,
    minHeight: 54,
    padding: theme.spacing(0.5, 1),
    border: `2px solid ${theme.palette.divider}`,
    borderRadius: 14,
    '&:has(input:checked)': {
        borderColor: theme.palette.primary.main,
        backgroundColor: theme.palette.background.raised,
    },
    '&:has(input:focus-visible)': { outline: '3px solid', outlineOffset: 2 },
}))
