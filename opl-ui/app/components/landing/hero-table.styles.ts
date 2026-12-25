import { styled } from '@mui/material/styles'

/** Fades out at the bottom, into the page */
export const TableArt = styled('svg')(({ theme }) => ({
    display: 'block',
    width: '100%',
    maxWidth: 520,
    margin: '0 auto',
    mask: 'linear-gradient(#000 55%, transparent 97%)',
    [theme.breakpoints.up('md')]: { maxWidth: 'none' },
}))
