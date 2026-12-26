import { styled } from '@mui/material/styles'

export const Rows = styled('ul')(({ theme }) => ({
    margin: theme.spacing(1.5, 0, 0),
    padding: 0,
    listStyle: 'none',
}))

export const Row = styled('li')(({ theme }) => ({
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1.5),
    minHeight: 68,
    padding: theme.spacing(1, 0),
    borderTop: `1px solid ${theme.palette.divider}`,
}))

export const RowText = styled('div')({ flexGrow: 1, minWidth: 0 })

export const Actions = styled('div')(({ theme }) => ({
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: theme.spacing(1),
}))

export const Paid = styled('span')(({ theme }) => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: theme.spacing(0.75),
    color: theme.palette.success.main,
    fontWeight: 600,
}))
