import { Box, type SxProps, type Theme } from '@mui/material'

import {
    CalendarIcon,
    ChatIcon,
    DashboardIcon,
    HelpIcon,
    HomeIcon,
    type IconComponent,
    MatchesIcon,
    PeopleIcon,
    PersonIcon,
    PhoneIcon,
    StandingsIcon,
    TrophyIcon,
    WebsiteIcon,
} from '~/components/icons'
import { useMatchChats, useMessages } from '~/lib/react-query'

export interface NavItem {
    label: string
    path: string
    icon: IconComponent
}

const dashboard: NavItem = { label: 'Dashboard', path: '/dashboard', icon: DashboardIcon }
const players: NavItem = { label: 'Players', path: '/players', icon: PeopleIcon }
const divisions: NavItem = { label: 'Divisions', path: '/divisions', icon: TrophyIcon }
const sessions: NavItem = { label: 'Sessions', path: '/sessions', icon: CalendarIcon }
const matches: NavItem = { label: 'Matches', path: '/matches', icon: MatchesIcon }
const home: NavItem = { label: 'Home', path: '/profile', icon: HomeIcon }
const standings: NavItem = { label: 'Standings', path: '/standings', icon: StandingsIcon }
const messages: NavItem = { label: 'Messages', path: '/messages', icon: ChatIcon }
const account: NavItem = { label: 'Your Account', path: '/account', icon: PersonIcon }
const help: NavItem = { label: 'Help', path: '/help', icon: HelpIcon }
const contact: NavItem = { label: 'Contact Us', path: '/contact', icon: PhoneIcon }
const leagueSite: NavItem = { label: 'League Site', path: '/', icon: WebsiteIcon }

interface Navigation {
    /** Everything, on a desktop */
    sidebar: NavItem[]
    /** Along the bottom of a phone */
    tabs: NavItem[]
    /** What the tabs have no room for */
    more: NavItem[]
}

export const adminNavigation: Navigation = {
    sidebar: [dashboard, players, divisions, sessions, matches, standings, messages, leagueSite],
    tabs: [dashboard, matches, players, messages],
    more: [divisions, sessions, standings, leagueSite],
}

export const playerNavigation: Navigation = {
    sidebar: [home, standings, messages, help, contact, leagueSite],
    tabs: [home, messages],
    // On a desktop, their name in the sidebar opens their account
    more: [standings, account, help, contact, leagueSite],
}

export const isCurrent = ({ path }: NavItem, pathname: string): boolean => {
    if (path === '/') {
        return pathname === '/'
    }

    // Players open a match's score from Home
    return pathname.startsWith(path) || (path === '/profile' && pathname.startsWith('/score/'))
}

/** How many announcements and chat messages the signed-in user hasn't read. */
export const useUnreadCount = (): number => {
    const { data: messages } = useMessages()
    const { data: chats } = useMatchChats()

    return (
        (messages?.filter((m) => !m.is_read).length ?? 0) +
        (chats?.reduce((total, c) => total + c.unread_count, 0) ?? 0)
    )
}

/** What a screen reader says for the item, when it's more than its label. */
export const navItemLabel = ({ label, path }: NavItem, unread: number): string | undefined =>
    path === '/messages' && unread > 0 ? `${label}, ${unread} unread` : undefined

/** The red number on Messages. Its link says the same through navItemLabel. */
export const UnreadCount: React.FC<{ count: number; sx?: SxProps<Theme> }> = ({ count, sx }) => (
    <Box
        aria-hidden
        component="span"
        sx={[
            {
                minWidth: 20,
                height: 20,
                px: '5px',
                borderRadius: '10px',
                bgcolor: 'error.main',
                color: 'error.contrastText',
                fontSize: '0.8rem',
                fontWeight: 700,
                lineHeight: '20px',
                textAlign: 'center',
            },
            ...(Array.isArray(sx) ? sx : [sx]),
        ]}
    >
        {count > 99 ? '99+' : count}
    </Box>
)
