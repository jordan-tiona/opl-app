import { MoreHoriz as MoreIcon } from '@mui/icons-material'
import { Box, ButtonBase, GlobalStyles, useTheme } from '@mui/material'
import { Link as RouterLink, useLocation } from 'react-router'

import { useAuth } from '~/lib'

import {
    adminNavigation,
    isCurrent,
    navItemLabel,
    playerNavigation,
    UnreadCount,
    useUnreadCount,
} from './navigation'

const HEIGHT = 'calc(66px + env(safe-area-inset-bottom))'

const tabSx = {
    position: 'relative',
    display: 'flex',
    flex: 1,
    flexDirection: 'column',
    gap: 0.5,
    height: 66,
    color: 'text.secondary',
    fontFamily: 'inherit',
    fontSize: '0.8rem',
    fontWeight: 600,
    // Inside the tab, where the edge of the screen can't cut it off
    '&.Mui-focusVisible': { outlineOffset: -3 },
    '&[aria-current]': { color: 'text.primary' },
    '&[aria-current] .MuiSvgIcon-root': { color: 'primary.main' },
} as const

interface BottomTabsProps {
    /** Opens the rest of the navigation, which only an admin has a tab for */
    onMore: () => void
}

/** The signed-in navigation on a phone. A desktop has Sidebar instead. */
export const BottomTabs: React.FC<BottomTabsProps> = ({ onMore }: BottomTabsProps) => {
    const theme = useTheme()
    const { pathname } = useLocation()
    const { user } = useAuth()
    const unread = useUnreadCount()
    const { tabs, more } = user?.is_admin ? adminNavigation : playerNavigation

    return (
        <>
            {/* Lets anything fixed to the bottom of the screen sit above the tabs */}
            <GlobalStyles
                styles={{
                    [theme.breakpoints.down('md')]: {
                        ':root': {
                            '--bottom-tabs-height': HEIGHT,
                            scrollPaddingBottom: HEIGHT,
                        },
                        // Google's badge on the contact form, which has to stay visible
                        '.grecaptcha-badge': {
                            bottom: `calc(14px + ${HEIGHT}) !important`,
                        },
                    },
                }}
            />
            <Box
                aria-label="Main"
                component="nav"
                sx={{
                    display: { xs: 'flex', md: 'none' },
                    position: 'sticky',
                    bottom: 0,
                    zIndex: 'appBar',
                    height: HEIGHT,
                    bgcolor: 'background.nav',
                    boxShadow: (t) => `0 -1px 0 ${t.palette.divider}`,
                }}
            >
                {tabs.map((item) => (
                    <ButtonBase
                        aria-current={isCurrent(item, pathname) ? 'page' : undefined}
                        aria-label={navItemLabel(item, unread)}
                        component={RouterLink}
                        key={item.path}
                        sx={tabSx}
                        to={item.path}
                    >
                        <item.icon />
                        {item.label}
                        {item.path === '/messages' && unread > 0 && (
                            <UnreadCount
                                count={unread}
                                sx={{ position: 'absolute', top: 6, left: 'calc(50% + 6px)' }}
                            />
                        )}
                    </ButtonBase>
                ))}
                {user?.is_admin && (
                    <ButtonBase
                        aria-current={more.some((item) => isCurrent(item, pathname)) || undefined}
                        aria-haspopup="dialog"
                        sx={tabSx}
                        onClick={onMore}
                    >
                        <MoreIcon />
                        More
                    </ButtonBase>
                )}
            </Box>
        </>
    )
}
