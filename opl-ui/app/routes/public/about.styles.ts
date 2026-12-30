import { Card, Table } from '@mui/material'
import { styled } from '@mui/material/styles'

export const SmallTable = styled(Table)(({ theme }) => ({
    '& td': {
        paddingTop: theme.spacing(1.25),
        paddingBottom: theme.spacing(1.25),
        fontSize: '1rem',
        fontVariantNumeric: 'tabular-nums',
    },
    '& td:first-of-type': { fontWeight: 700 },
    '& tr:last-child td': { borderBottom: 0 },
}))

export const Facts = styled(Card)(({ theme }) => ({
    margin: theme.spacing(3, 0, 0),
    padding: theme.spacing(0, 2),
    borderRadius: 22,
    [theme.breakpoints.up('md')]: { padding: theme.spacing(0, 2.75) },
})) as typeof Card

export const Fact = styled('div')(({ theme }) => ({
    display: 'flex',
    gap: theme.spacing(2),
    padding: theme.spacing(1.5, 0),
    '& + &': { borderTop: `1px solid ${theme.palette.divider}` },
}))

export const FactLabel = styled('dt')(({ theme }) => ({
    ...theme.typography.body1,
    flexShrink: 0,
    width: 96,
    color: theme.palette.text.secondary,
}))

/** Keeps a weight like 12–4 on one line */
export const Weight = styled('span')({ whiteSpace: 'nowrap' })

export const FactValue = styled('dd')(({ theme }) => ({
    ...theme.typography.body1,
    margin: 0,
    fontWeight: 600,
}))
