import { MenuItem } from '@mui/material'
import { styled } from '@mui/material/styles'

/** The only division there is, and what its players get */
export const DivisionLine = styled('p')(({ theme }) => ({
    ...theme.typography.body2,
    margin: 0,
    color: theme.palette.text.secondary,
}))

export const DivisionOption = styled(MenuItem)(({ theme }) => ({
    gap: theme.spacing(0.5),
    paddingLeft: theme.spacing(0.5),
    whiteSpace: 'normal',
}))

export const OptionText = styled('span')(({ theme }) => ({
    ...theme.typography.body2,
    color: theme.palette.text.secondary,
}))

export const OptionName = styled('span')(({ theme }) => ({
    ...theme.typography.body1,
    color: theme.palette.text.primary,
    fontWeight: 600,
}))
