import { styled } from '@mui/material/styles'

export const NameForm = styled('form')(({ theme }) => ({
    display: 'grid',
    gap: theme.spacing(1.5),
    paddingTop: theme.spacing(0.5),
}))
