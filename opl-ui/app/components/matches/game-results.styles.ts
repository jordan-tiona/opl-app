import { Table } from '@mui/material'
import { styled } from '@mui/material/styles'

export const Results = styled(Table)(({ theme }) => ({
    tableLayout: 'fixed',
    '& th, & td': { padding: theme.spacing(1.1, 1) },
    '& th:first-of-type, & td:first-of-type': { width: 64, paddingLeft: 0 },
    '& td': { fontSize: '1rem', fontVariantNumeric: 'tabular-nums' },
    '& tr:last-child td': { borderBottom: 0 },
}))

export const Balls = styled('span')<{ won: boolean }>(({ theme, won }) => ({
    display: 'inline-block',
    minWidth: 28,
    marginRight: theme.spacing(1),
    color: won ? theme.palette.text.primary : theme.palette.text.secondary,
    fontWeight: won ? 700 : 500,
}))

/** The player's rating after the game, and how much it changed */
export const NewRating = styled('span')(({ theme }) => ({
    color: theme.palette.text.secondary,
    whiteSpace: 'nowrap',
}))
