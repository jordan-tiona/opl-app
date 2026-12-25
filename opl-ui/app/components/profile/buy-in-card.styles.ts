import { Card } from '@mui/material'
import { styled } from '@mui/material/styles'

/** Gold like the current week's match, because it comes before playing any */
export const BuyInSection = styled(Card)(({ theme }) => ({
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: theme.spacing(1.5),
    marginBottom: theme.spacing(2.5),
    padding: theme.spacing(2.25),
    border: `1px solid ${theme.palette.primary.main}`,
    borderRadius: 26,
    [theme.breakpoints.up('sm')]: { padding: theme.spacing(3) },
})) as typeof Card
