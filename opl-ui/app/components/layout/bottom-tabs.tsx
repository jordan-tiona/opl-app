import { GlobalStyles, useTheme } from '@mui/material'
import { Link as RouterLink, useLocation } from 'react-router'

import { MoreIcon } from '~/components/icons'
import { useAuth } from '~/lib'

import { TabBar, TabButton, TABS_HEIGHT, TabUnread } from './bottom-tabs.styles'
import {
    adminNavigation,
    isCurrent,
    navItemLabel,
    playerNavigation,
    useUnreadCount,
} from './navigation'

interface BottomTabsProps {
    /** Opens the rest of the navigation */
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
                            '--bottom-tabs-height': TABS_HEIGHT,
                            scrollPaddingBottom: TABS_HEIGHT,
                        },
                        // Google's badge on the contact form, which has to stay visible
                        '.grecaptcha-badge': {
                            bottom: `calc(14px + ${TABS_HEIGHT}) !important`,
                        },
                    },
                }}
            />
            <TabBar aria-label="Main">
                {tabs.map((item) => (
                    <TabButton
                        aria-current={isCurrent(item, pathname) ? 'page' : undefined}
                        aria-label={navItemLabel(item, unread)}
                        component={RouterLink}
                        key={item.path}
                        to={item.path}
                    >
                        <item.icon />
                        {item.label}
                        {item.path === '/messages' && unread > 0 && (
                            <TabUnread count={unread} />
                        )}
                    </TabButton>
                ))}
                <TabButton
                    aria-current={more.some((item) => isCurrent(item, pathname)) || undefined}
                    aria-haspopup="dialog"
                    onClick={onMore}
                >
                    <MoreIcon />
                    More
                </TabButton>
            </TabBar>
        </>
    )
}
