import { MenuItem } from '@mui/material'
import { styled } from '@mui/material/styles'

/** The only division there is, and what its players get */
export const DivisionLine = styled('p')(({ theme }) => ({
    ...theme.typography.body2,
    margin: 0,
    color: theme.palette.text.secondary,
}))

/** What's chosen, on as many lines as it takes */
export const Chips = styled('div')(({ theme }) => ({
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.spacing(0.75),
    // The usual gray is hard to see on the chip
    '& .MuiChip-root .MuiChip-deleteIcon': { color: theme.palette.text.primary },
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
