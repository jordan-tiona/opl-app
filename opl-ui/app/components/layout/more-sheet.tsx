import { Box, Button, ButtonBase, Drawer, Typography } from '@mui/material'
import { Link as RouterLink, useLocation } from 'react-router'

import { LogoutIcon } from '~/components/icons'
import { useAuth } from '~/lib'

import { adminNavigation, isCurrent } from './navigation'

/** A row that opens a page, in this menu and on a player's account page */
export const menuRowSx = {
    display: 'flex',
    justifyContent: 'flex-start',
    gap: 2,
    width: '100%',
    minHeight: 54,
    px: 1,
    borderTop: 1,
    borderColor: 'divider',
    fontFamily: 'inherit',
    fontSize: '1rem',
    fontWeight: 600,
    textAlign: 'left',
    '&[aria-current] .MuiSvgIcon-root': { color: 'primary.main' },
} as const

interface MoreSheetProps {
    open: boolean
    onClose: () => void
}

/**
 * What an admin's tabs have no room for on a phone: the other pages, and signing out. Players
 * have those on their account page.
 */
export const MoreSheet: React.FC<MoreSheetProps> = ({ open, onClose }: MoreSheetProps) => {
    const { pathname } = useLocation()
    const { user, logout } = useAuth()

    return (
        <Drawer
            anchor="bottom"
            open={open}
            slotProps={{
                paper: {
                    'aria-labelledby': 'more-sheet-title',
                    'aria-modal': true,
                    role: 'dialog',
                    sx: {
                        px: 2,
                        pt: 2.5,
                        pb: 'calc(20px + env(safe-area-inset-bottom))',
                        border: 1,
                        borderColor: 'divider',
                        borderBottom: 0,
                        borderRadius: '24px 24px 0 0',
                    },
                },
            }}
            onClose={onClose}
        >
            <Typography noWrap id="more-sheet-title" sx={{ px: 1, pb: 1.5 }} variant="h6">
                {user?.name ?? user?.email}
            </Typography>
            <Box component="nav">
                {adminNavigation.more.map((item) => (
                    <ButtonBase
                        aria-current={isCurrent(item, pathname) ? 'page' : undefined}
                        component={RouterLink}
                        key={item.path}
                        sx={menuRowSx}
                        to={item.path}
                        onClick={onClose}
                    >
                        <item.icon />
                        {item.label}
                    </ButtonBase>
                ))}
            </Box>
            <ButtonBase sx={menuRowSx} onClick={logout}>
                <LogoutIcon />
                Sign Out
            </ButtonBase>
            <Button sx={{ mt: 1.5, minHeight: 48 }} variant="outlined" onClick={onClose}>
                Close
            </Button>
        </Drawer>
    )
}
