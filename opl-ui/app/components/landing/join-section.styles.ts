import { styled } from '@mui/material/styles'

export const JoinPanel = styled('section')(({ theme }) => ({
    padding: theme.spacing(4.5, 0),
    borderTop: `6px solid ${theme.palette.primary.main}`,
    backgroundColor: theme.palette.background.paper,
    [theme.breakpoints.up('md')]: { padding: theme.spacing(8, 0) },
}))

/** The form is under the title on a phone, and beside it on a desktop */
export const JoinLayout = styled('div')(({ theme }) => ({
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    gap: theme.spacing(2.5),
    alignItems: 'start',
    maxWidth: 1120,
    margin: '0 auto',
    padding: theme.spacing(0, 2),
    [theme.breakpoints.up('md')]: {
        gridTemplateColumns: '1fr 1.1fr',
        gap: theme.spacing(7),
        padding: theme.spacing(0, 4),
    },
}))

export const JoinTitle = styled('h2')(({ theme }) => ({
    ...theme.typography.h2,
    margin: 0,
    // The join buttons focus it
    outline: 'none',
    fontSize: 'clamp(2.5rem, 11vw, 4rem)',
    lineHeight: 0.92,
    [theme.breakpoints.up('md')]: { fontSize: '4rem' },
}))

export const JoinText = styled('p')(({ theme }) => ({
    ...theme.typography.body1,
    margin: theme.spacing(1.75, 0, 0),
    fontSize: '1.15rem',
}))
