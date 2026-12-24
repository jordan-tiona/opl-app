import { Avatar, Box, ButtonBase, Typography } from '@mui/material'
import { Link as RouterLink, useLocation } from 'react-router'

import { LogoutIcon, PersonIcon } from '~/components/icons'
import { useAuth } from '~/lib'

import {
    adminNavigation,
    isCurrent,
    navItemLabel,
    playerNavigation,
    UnreadCount,
    useUnreadCount,
} from './navigation'

export const SIDEBAR_WIDTH = 232

const itemSx = {
    display: 'flex',
    justifyContent: 'flex-start',
    gap: 1.5,
    width: '100%',
    minHeight: 46,
    px: 1.5,
    borderRadius: 3,
    color: 'text.secondary',
    fontFamily: 'inherit',
    fontSize: '1rem',
    fontWeight: 600,
    textAlign: 'left',
    '&:hover': { bgcolor: 'background.paper', color: 'text.primary' },
    '&[aria-current]': { bgcolor: 'background.raised', color: 'text.primary' },
    '&[aria-current] .MuiSvgIcon-root': { color: 'primary.main' },
} as const

/** The signed-in navigation on a desktop. Phones have BottomTabs instead. */
export const Sidebar: React.FC = () => {
    const { pathname } = useLocation()
    const { user, logout } = useAuth()
    const unread = useUnreadCount()
    const { sidebar } = user?.is_admin ? adminNavigation : playerNavigation

    return (
        <Box
            aria-label="Main"
            component="nav"
            sx={{
                display: { xs: 'none', md: 'flex' },
                flexDirection: 'column',
                flexShrink: 0,
                width: SIDEBAR_WIDTH,
                position: 'sticky',
                top: 0,
                height: '100dvh',
                overflowY: 'auto',
                px: 1.5,
                py: 2,
                bgcolor: 'background.nav',
                borderRight: 1,
                borderColor: 'divider',
            }}
        >
            <Box
                alt="CSOPL"
                component="img"
                src="/img/csopl-logo-transparent.svg"
                sx={{ alignSelf: 'flex-start', height: 46, mx: 1, mb: 2 }}
            />
            {sidebar.map((item) => (
                <ButtonBase
                    aria-current={isCurrent(item, pathname) ? 'page' : undefined}
                    aria-label={navItemLabel(item, unread)}
                    component={RouterLink}
                    key={item.path}
                    sx={itemSx}
                    to={item.path}
                >
                    <item.icon />
                    {item.label}
                    {item.path === '/messages' && unread > 0 && (
                        <UnreadCount count={unread} sx={{ ml: 'auto' }} />
                    )}
                </ButtonBase>
            ))}

            {user && (
                <Box sx={{ mt: 'auto', pt: 2 }}>
                    <Box
                        sx={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 1.5,
                            px: 1.5,
                            pt: 2,
                            pb: 1,
                            borderTop: 1,
                            borderColor: 'divider',
                        }}
                    >
                        <Avatar src={user.picture ?? undefined} sx={{ width: 32, height: 32 }}>
                            <PersonIcon fontSize="small" />
                        </Avatar>
                        <Typography noWrap fontWeight={600} variant="body2">
                            {user.name ?? user.email}
                        </Typography>
                    </Box>
                    <ButtonBase sx={itemSx} onClick={logout}>
                        <LogoutIcon />
                        Sign Out
                    </ButtonBase>
                </Box>
            )}
        </Box>
    )
}
