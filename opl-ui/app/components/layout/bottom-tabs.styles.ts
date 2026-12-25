import { ButtonBase } from '@mui/material'
import { styled } from '@mui/material/styles'

import { UnreadCount } from './navigation'

export const TABS_HEIGHT = 'calc(66px + env(safe-area-inset-bottom))'

export const TabBar = styled('nav')(({ theme }) => ({
    display: 'flex',
    position: 'sticky',
    bottom: 0,
    zIndex: theme.zIndex.appBar,
    height: TABS_HEIGHT,
    backgroundColor: theme.palette.background.nav,
    boxShadow: `0 -1px 0 ${theme.palette.divider}`,
    [theme.breakpoints.up('md')]: { display: 'none' },
}))

export const TabButton = styled(ButtonBase)(({ theme }) => ({
    position: 'relative',
    display: 'flex',
    flex: 1,
    flexDirection: 'column',
    gap: theme.spacing(0.5),
    height: 66,
    color: theme.palette.text.secondary,
    fontFamily: 'inherit',
    fontSize: '0.8rem',
    fontWeight: 600,
    // Cancels the page's scroll padding. It would count the tabs as covered, so the page would jump
    // to its end each time one gets the focus, such as when More closes.
    scrollMarginBottom: `calc(-1 * ${TABS_HEIGHT})`,
    // Inside the tab, where the edge of the screen can't cut it off
    '&.Mui-focusVisible': { outlineOffset: -3 },
    '&[aria-current]': { color: theme.palette.text.primary },
    '&[aria-current] .MuiSvgIcon-root': { color: theme.palette.primary.main },
})) as typeof ButtonBase

/** On the corner of the icon */
export const TabUnread = styled(UnreadCount)({
    position: 'absolute',
    top: 6,
    left: 'calc(50% + 6px)',
})
