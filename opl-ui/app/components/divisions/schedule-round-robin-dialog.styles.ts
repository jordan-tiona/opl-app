import { FormControlLabel } from '@mui/material'
import { styled } from '@mui/material/styles'

export const Divisions = styled('div')(({ theme }) => ({
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(0.75),
    padding: theme.spacing(0.5, 0),
}))

export const DivisionChoice = styled(FormControlLabel)({
    marginRight: 0,
})

export const DivisionLine = styled('span')(({ theme }) => ({
    ...theme.typography.body2,
    color: theme.palette.text.secondary,
}))
