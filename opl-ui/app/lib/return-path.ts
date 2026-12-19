const KEY = 'opl_return_path'

/**
 * Remember a chat link opened while logged out, such as one from an email, so
 * that logging in leads there. Other pages keep going to the usual start page.
 */
export const saveReturnPath = (path: string): void => {
    if (path.startsWith('/messages?')) {
        sessionStorage.setItem(KEY, path)
    }
}

export const takeReturnPath = (): string | null => {
    const path = sessionStorage.getItem(KEY)

    sessionStorage.removeItem(KEY)

    return path
}
