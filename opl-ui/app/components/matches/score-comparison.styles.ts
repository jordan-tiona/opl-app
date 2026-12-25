import { Table, TableRow } from '@mui/material'
import { alpha, styled } from '@mui/material/styles'

export const Winner = styled('span')<{ accent: 'primary' | 'info' }>(({ theme, accent }) => ({
    color: theme.palette[accent].main,
}))

export const Comparison = styled(Table)(({ theme }) => ({
    tableLayout: 'fixed',
    '& th, & td': { padding: theme.spacing(1.1, 1), overflowWrap: 'anywhere' },
    '& td': { fontSize: '1rem', fontWeight: 700 },
    '& tr:last-child td': { borderBottom: 0 },
}))

/** Marked if the players entered it differently */
export const GameRow = styled(TableRow, {
    shouldForwardProp: (prop) => prop !== 'different',
})<{ different: boolean }>(({ theme, different }) => ({
    backgroundColor: different ? alpha(theme.palette.warning.main, 0.2) : undefined,
}))

export const Differs = styled('span')(({ theme }) => ({
    ...theme.typography.caption,
    display: 'block',
    lineHeight: 1.2,
}))
