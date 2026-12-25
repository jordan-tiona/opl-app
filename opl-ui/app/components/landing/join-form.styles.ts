import { FormLabel } from '@mui/material'
import { styled } from '@mui/material/styles'

/** Shown instead of the form: that it was sent, or that sign-ups are closed */
export const Notice = styled('div')(({ theme }) => ({
    display: 'flex',
    gap: theme.spacing(1.5),
    maxWidth: 520,
    padding: theme.spacing(2.25),
    borderRadius: 16,
    // It's focused when it takes the form's place, to have it read out
    outline: 'none',
    backgroundColor: theme.palette.background.raised,
}))

export const Form = styled('form')(({ theme }) => ({
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(2.25),
    maxWidth: 520,
}))

export const FieldLabel = styled(FormLabel)(({ theme }) => ({
    marginBottom: theme.spacing(0.75),
    fontWeight: 600,
    '&, &.Mui-focused': { color: theme.palette.text.primary },
}))
