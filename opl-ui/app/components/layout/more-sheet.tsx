import { Button, Typography } from '@mui/material'
import { Link as RouterLink, useLocation } from 'react-router'

import { LogoutIcon } from '~/components/icons'
import { useAuth } from '~/lib'

import { Sheet, SheetItem } from './more-sheet.styles'
import { adminNavigation, isCurrent, playerNavigation } from './navigation'

interface MoreSheetProps {
    open: boolean
    onClose: () => void
}

/** What the tabs have no room for on a phone: the other pages, and signing out. */
export const MoreSheet: React.FC<MoreSheetProps> = ({ open, onClose }: MoreSheetProps) => {
    const { pathname } = useLocation()
    const { user, logout } = useAuth()
    const { more } = user?.is_admin ? adminNavigation : playerNavigation

    return (
        <Sheet
            anchor="bottom"
            open={open}
            slotProps={{
                paper: {
                    'aria-labelledby': 'more-sheet-title',
                    'aria-modal': true,
                    role: 'dialog',
                },
            }}
            onClose={onClose}
        >
            <Typography noWrap id="more-sheet-title" sx={{ px: 1, pb: 1.5 }} variant="h6">
                {user?.name ?? user?.email}
            </Typography>
            <nav>
                {more.map((item) => (
                    <SheetItem
                        aria-current={isCurrent(item, pathname) ? 'page' : undefined}
                        component={RouterLink}
                        key={item.path}
                        to={item.path}
                        onClick={onClose}
                    >
                        <item.icon />
                        {item.label}
                    </SheetItem>
                ))}
            </nav>
            <SheetItem onClick={logout}>
                <LogoutIcon />
                Sign Out
            </SheetItem>
            <Button sx={{ mt: 1.5, minHeight: 48 }} variant="outlined" onClick={onClose}>
                Close
            </Button>
        </Sheet>
    )
}
