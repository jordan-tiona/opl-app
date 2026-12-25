import { styled } from '@mui/material/styles'

/** The search and the division, next to each other where there's room */
export const Filters = styled('div')(({ theme }) => ({
    display: 'grid',
    gridTemplateColumns: '1fr',
    gap: theme.spacing(1.5),
    marginBottom: theme.spacing(2.5),
    [theme.breakpoints.up('sm')]: { gridTemplateColumns: '1fr 220px' },
}))
