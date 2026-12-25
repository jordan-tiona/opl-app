import type { User } from './types'

/** The pages only admins can open. Anyone else who tries is sent to their profile. */
export const ADMIN_PATHS = ['/dashboard', '/players', '/divisions', '/sessions', '/matches']

export const isAdminPath = (pathname: string): boolean =>
    ADMIN_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))

/** Where the app opens for someone signed in, and what a button that goes there says. */
export const appHome = ({ is_admin }: Pick<User, 'is_admin'>): { label: string; path: string } =>
    is_admin
        ? { label: 'Open Dashboard', path: '/dashboard' }
        : { label: 'Go to App', path: '/profile' }
