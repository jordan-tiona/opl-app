import { Avatar, Typography } from '@mui/material'
import { Link as RouterLink, useLocation } from 'react-router'

import { LogoutIcon, PersonIcon } from '~/components/icons'
import { useAuth } from '~/lib'

import {
    adminNavigation,
    isCurrent,
    navItemLabel,
    playerNavigation,
    useUnreadCount,
} from './navigation'
import {
    Account,
    AdminName,
    Logo,
    SidebarEnd,
    SidebarItem,
    SidebarNav,
    SidebarUnread,
} from './sidebar.styles'

/** The signed-in navigation on a desktop. Phones have BottomTabs instead. */
export const Sidebar: React.FC = () => {
    const { pathname } = useLocation()
    const { user, logout } = useAuth()
    const unread = useUnreadCount()
    const { sidebar } = user?.is_admin ? adminNavigation : playerNavigation
    const name = user?.name ?? user?.email
    const who = (
        <>
            <Avatar src={user?.picture ?? undefined} sx={{ width: 32, height: 32, ml: -0.5 }}>
                <PersonIcon fontSize="small" />
            </Avatar>
            <Typography noWrap fontWeight={600} variant="body2">
                {name}
            </Typography>
        </>
    )

    return (
        <SidebarNav aria-label="Main">
            <Logo alt="CSOPL" src="/img/csopl-logo-transparent.svg" />
            {sidebar.map((item) => (
                <SidebarItem
                    aria-current={isCurrent(item, pathname) ? 'page' : undefined}
                    aria-label={navItemLabel(item, unread)}
                    component={RouterLink}
                    key={item.path}
                    to={item.path}
                >
                    <item.icon />
                    {item.label}
                    {item.path === '/messages' && unread > 0 && (
                        <SidebarUnread count={unread} />
                    )}
                </SidebarItem>
            ))}

            {user && (
                <SidebarEnd>
                    <Account>
                        {user.is_admin ? (
                            <AdminName>{who}</AdminName>
                        ) : (
                            <SidebarItem
                                aria-current={pathname === '/account' ? 'page' : undefined}
                                aria-label={`Your account, ${name}`}
                                component={RouterLink}
                                to="/account"
                            >
                                {who}
                            </SidebarItem>
                        )}
                    </Account>
                    <SidebarItem onClick={logout}>
                        <LogoutIcon />
                        Sign Out
                    </SidebarItem>
                </SidebarEnd>
            )}
        </SidebarNav>
    )
}
