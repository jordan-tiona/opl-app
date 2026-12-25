import { styled } from '@mui/material/styles'

/** Scrolls by itself, so the buttons stay in view */
export const Weeks = styled('div', {
    shouldForwardProp: (prop) => prop !== 'isBusy',
})<{ isBusy: boolean }>(({ theme, isBusy }) => ({
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(2),
    maxHeight: '30dvh',
    overflowY: 'auto',
    padding: theme.spacing(2),
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: 16,
    opacity: isBusy ? 0.5 : 1,
    [theme.breakpoints.up('md')]: { maxHeight: '40dvh' },
}))

export const WeekHeading = styled('h3')(({ theme }) => ({
    ...theme.typography.body1,
    margin: 0,
    fontWeight: 700,
}))

export const WeekDates = styled('span')(({ theme }) => ({
    color: theme.palette.text.secondary,
    fontWeight: theme.typography.body1.fontWeight,
}))

export const WeekMatches = styled('ul')({
    margin: 0,
    padding: 0,
    listStyle: 'none',
})

export const WeekMatch = styled('li', {
    shouldForwardProp: (prop) => prop !== 'isBye',
})<{ isBye: boolean }>(({ theme, isBye }) => ({
    ...theme.typography.body1,
    marginTop: theme.spacing(0.5),
    color: isBye ? theme.palette.text.secondary : undefined,
}))

/** Side by side under the main button */
export const OtherButtons = styled('div')(({ theme }) => ({
    display: 'flex',
    gap: theme.spacing(1),
    '& > *': { flex: 1, minHeight: 44 },
}))
