import { styled } from '@mui/material/styles'

import { SHEET_PADDING_BOTTOM } from '~/components/common'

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

/** Stays at the bottom of the window while the rest scrolls behind it, over the window's own bottom
 * padding */
export const Buttons = styled('div')(({ theme }) => ({
    position: 'sticky',
    bottom: 0,
    zIndex: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(1.5),
    padding: theme.spacing(1, 0),
    paddingBottom: SHEET_PADDING_BOTTOM,
    backgroundColor: theme.palette.background.paper,
    // The window's spacing sets the margins of everything in it
    '&&': { marginBottom: `calc(-1 * ${SHEET_PADDING_BOTTOM})` },
}))

/** Side by side under the main button */
export const OtherButtons = styled('div')(({ theme }) => ({
    display: 'flex',
    gap: theme.spacing(1),
    '& > *': { flex: 1, minHeight: 44 },
}))
