import { Link, Table, TableCell, TableRow } from '@mui/material'
import { styled } from '@mui/material/styles'

import { medalColors } from '~/theme'

export const Standings = styled(Table)(({ theme }) => ({
    '& th, & td': {
        paddingLeft: theme.spacing(1),
        paddingRight: theme.spacing(1),
        fontVariantNumeric: 'tabular-nums',
        [theme.breakpoints.up('md')]: {
            paddingLeft: theme.spacing(1.5),
            paddingRight: theme.spacing(1.5),
        },
    },
    '& td': {
        paddingTop: theme.spacing(1.25),
        paddingBottom: theme.spacing(1.25),
        fontSize: '1rem',
    },
    '& th:first-of-type, & td:first-of-type': {
        width: 52,
        paddingLeft: theme.spacing(1.75),
        paddingRight: theme.spacing(0.5),
    },
    '& th:last-child, & td:last-child': {
        paddingRight: theme.spacing(1.75),
        [theme.breakpoints.up('md')]: { paddingRight: theme.spacing(2.25) },
    },
    '& tr:last-child td': { borderBottom: 0 },
}))

/** A player's row, marked if it's the signed-in player's own */
export const PlayerRow = styled(TableRow, {
    shouldForwardProp: (prop) => prop !== 'isYou',
})<{ isYou: boolean }>(
    ({ theme, isYou }) =>
        isYou && {
            backgroundColor: theme.palette.background.raised,
            '& td:first-of-type': { boxShadow: `inset 5px 0 ${theme.palette.primary.main}` },
        },
)

/** Only the first three have a medal's color */
export const Rank = styled('span')<{ rank: number }>(({ theme, rank }) => ({
    display: 'inline-grid',
    placeItems: 'center',
    width: 30,
    height: 30,
    borderRadius: '50%',
    backgroundColor: medalColors[rank - 1]?.bgcolor,
    color: medalColors[rank - 1]?.color ?? theme.palette.text.secondary,
    fontWeight: 700,
}))

export const PlayerCell = styled(TableCell)({ position: 'relative' })

/** The name, and what's said about the player next to it */
export const NameLine = styled('div')(({ theme }) => ({
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: theme.spacing(1),
    fontWeight: 600,
    overflowWrap: 'anywhere',
}))

export const PlayerLink = styled(Link)({
    // Tapping anywhere next to it in the cell works too
    '&::after': { content: '""', position: 'absolute', inset: 0 },
}) as typeof Link

/** What the columns say on a desktop, under the name on a phone */
export const PhoneDetails = styled('p')(({ theme }) => ({
    ...theme.typography.body2,
    margin: 0,
    color: theme.palette.text.secondary,
    [theme.breakpoints.up('md')]: { display: 'none' },
}))

export const Points = styled('span')(({ theme }) => ({
    ...theme.typography.h5,
    lineHeight: 1,
}))
