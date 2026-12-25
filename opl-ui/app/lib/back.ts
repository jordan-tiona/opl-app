import { useLocation, useNavigate } from 'react-router'

interface BackState {
    backLabel?: string
    backPath?: string
}

/**
 * Navigation options for opening a page, so its Back button can name the page it returns to. With
 * a path, it goes there instead of to the previous page.
 */
export const backTo = (label: string, path?: string): { state: BackState } => ({
    state: { backLabel: label, backPath: path },
})

/**
 * A Back button that returns to wherever the user came from. If they opened the page from
 * outside the app (a bookmark or a link), there's nowhere to go back to, so it goes to `fallback`.
 */
export const useBack = (fallback: string): { label: string; go: () => void } => {
    const location = useLocation()
    const navigate = useNavigate()
    const cameFromApp = location.key !== 'default'
    const state = cameFromApp ? (location.state as BackState | null) : null

    return {
        label: state?.backLabel ? `Back to ${state.backLabel}` : 'Back',
        go: () =>
            cameFromApp && !state?.backPath
                ? navigate(-1)
                : navigate(state?.backPath ?? fallback),
    }
}
