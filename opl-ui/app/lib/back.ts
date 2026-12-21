import { useLocation, useNavigate } from 'react-router'

interface BackState {
    backLabel?: string
}

/** Navigation options for opening a page, so its Back button can name the page it returns to. */
export const backTo = (label: string): { state: BackState } => ({ state: { backLabel: label } })

/**
 * A Back button that returns to wherever the user came from. If they opened the page from
 * outside the app (a bookmark or a link), there's nowhere to go back to, so it goes to `fallback`.
 */
export const useBack = (fallback: string): { label: string; go: () => void } => {
    const location = useLocation()
    const navigate = useNavigate()
    const cameFromApp = location.key !== 'default'
    const backLabel = cameFromApp ? (location.state as BackState | null)?.backLabel : undefined

    return {
        label: backLabel ? `Back to ${backLabel}` : 'Back',
        go: () => (cameFromApp ? navigate(-1) : navigate(fallback)),
    }
}
