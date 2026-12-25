import { styled } from '@mui/material/styles'

export const PaymentList = styled('ul')(({ theme }) => ({
    margin: theme.spacing(1.5, 0, 0),
    padding: 0,
    listStyle: 'none',
}))

export const PaymentRow = styled('li')(({ theme }) => ({
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1.5),
    minHeight: 74,
    padding: theme.spacing(1.5, 0),
    borderTop: `1px solid ${theme.palette.divider}`,
}))

export const PaymentText = styled('div')({ flexGrow: 1, minWidth: 0 })

export const NoWrap = styled('span')({ whiteSpace: 'nowrap' })
