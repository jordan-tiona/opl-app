import { styled } from '@mui/material/styles'

/** The contact details and the record, next to each other on a wide screen */
export const Panels = styled('div')(({ theme }) => ({
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    alignItems: 'start',
    gap: theme.spacing(2.5),
    marginBottom: theme.spacing(3.5),
    [theme.breakpoints.up('lg')]: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
}))
