import { TableRow } from '@mui/material'
import { alpha, styled } from '@mui/material/styles'

/** A game in the player's score, marked if their opponent's score has it differently */
export const SentGameRow = styled(TableRow, {
    shouldForwardProp: (prop) => prop !== 'different',
})<{ different: boolean }>(({ theme, different }) => ({
    backgroundColor: different ? alpha(theme.palette.warning.main, 0.2) : undefined,
    '& td': { fontWeight: different ? 700 : undefined },
    '&:last-child td': { borderBottom: 0 },
}))

export const RuleList = styled('ul')(({ theme }) => ({
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(0.5),
    margin: theme.spacing(0.5, 0, 0),
    paddingLeft: theme.spacing(2.5),
}))
