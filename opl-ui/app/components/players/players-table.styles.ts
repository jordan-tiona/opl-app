import { Table, TableRow } from '@mui/material'
import { styled } from '@mui/material/styles'

export const Players = styled(Table)(({ theme }) => ({
    '& td': {
        paddingTop: theme.spacing(1.25),
        paddingBottom: theme.spacing(1.25),
        fontSize: '1rem',
        overflowWrap: 'anywhere',
    },
    '& tr:last-child td': { borderBottom: 0 },
}))

/** Opens the player's page */
export const PlayerRow = styled(TableRow)(({ theme }) => ({
    cursor: 'pointer',
    '&:hover': { backgroundColor: theme.palette.background.raised },
}))

/** What the columns say on a desktop, under the name on a phone */
export const PhoneDetails = styled('p')(({ theme }) => ({
    ...theme.typography.body2,
    margin: 0,
    color: theme.palette.text.secondary,
    [theme.breakpoints.up('md')]: { display: 'none' },
}))
