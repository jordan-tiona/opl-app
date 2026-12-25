import { styled } from '@mui/material/styles'

/** Cancel, and a wider button for what the dialog is for */
export const DialogActions = styled('div')(({ theme }) => ({
    display: 'grid',
    gridTemplateColumns: '1fr 1.5fr',
    gap: theme.spacing(1.25),
    paddingTop: theme.spacing(0.5),
}))
