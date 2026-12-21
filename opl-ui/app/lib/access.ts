/** The pages only admins can open. Anyone else who tries is sent to their profile. */
export const ADMIN_PATHS = ['/dashboard', '/players', '/divisions', '/sessions', '/matches']

export const isAdminPath = (pathname: string): boolean =>
    ADMIN_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))
