import { ButtonBase } from '@mui/material'
import { styled, type Theme } from '@mui/material/styles'

import { UnreadCount } from './navigation'

export const SidebarNav = styled('nav')(({ theme }) => ({
    display: 'flex',
    flexDirection: 'column',
    flexShrink: 0,
    position: 'sticky',
    top: 0,
    width: 232,
    height: '100dvh',
    padding: theme.spacing(2, 1.5),
    overflowY: 'auto',
    borderRight: `1px solid ${theme.palette.divider}`,
    backgroundColor: theme.palette.background.nav,
    [theme.breakpoints.down('md')]: { display: 'none' },
}))

export const Logo = styled('img')(({ theme }) => ({
    alignSelf: 'flex-start',
    height: 46,
    margin: theme.spacing(0, 1, 2),
}))

const row = (theme: Theme) =>
    ({
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-start',
        gap: theme.spacing(1.5),
        width: '100%',
        minHeight: 46,
        padding: theme.spacing(0, 1.5),
        borderRadius: 12,
        color: theme.palette.text.secondary,
        fontFamily: 'inherit',
        fontSize: '1rem',
        fontWeight: 600,
        textAlign: 'left',
    }) as const

export const SidebarItem = styled(ButtonBase)(({ theme }) => ({
    ...row(theme),
    '&:hover': {
        backgroundColor: theme.palette.background.paper,
        color: theme.palette.text.primary,
    },
    '&[aria-current]': {
        backgroundColor: theme.palette.background.raised,
        color: theme.palette.text.primary,
    },
    '&[aria-current] .MuiSvgIcon-root': { color: theme.palette.primary.main },
})) as typeof ButtonBase

/** An admin's name. They have no account page for it to open. */
export const AdminName = styled('div')(({ theme }) => row(theme))

export const SidebarUnread = styled(UnreadCount)({ marginLeft: 'auto' })

export const SidebarEnd = styled('div')(({ theme }) => ({
    marginTop: 'auto',
    paddingTop: theme.spacing(2),
}))

export const Account = styled('div')(({ theme }) => ({
    paddingTop: theme.spacing(1),
    borderTop: `1px solid ${theme.palette.divider}`,
}))
