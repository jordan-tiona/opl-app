import { useEffect, useState } from 'react'

// Remembers, per device, that a player has seen the Help page or closed the hint about it
const KEY = 'csopl_help_seen'

export const markHelpSeen = (): void => {
    try {
        localStorage.setItem(KEY, '1')
    } catch {
        // Private browsing can block storage; the hint just shows again
    }
}

/** Whether to point a player to the Help page: until they open it or close the hint */
export const useHelpHint = (): { show: boolean; dismiss: () => void } => {
    // Read after the first render, since the server can't see localStorage
    const [show, setShow] = useState(false)

    useEffect(() => {
        try {
            setShow(!localStorage.getItem(KEY))
        } catch {
            setShow(false)
        }
    }, [])

    return {
        show,
        dismiss: () => {
            markHelpSeen()
            setShow(false)
        },
    }
}
