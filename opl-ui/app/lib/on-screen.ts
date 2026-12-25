import { type RefObject, useEffect, useState } from 'react'

/** Whether the element is on screen, or within margin of it. Undefined until the browser says. */
export const useOnScreen = (
    ref: RefObject<Element | null>,
    margin = '0px',
): boolean | undefined => {
    const [onScreen, setOnScreen] = useState<boolean>()

    useEffect(() => {
        if (!ref.current) {
            return
        }

        const observer = new IntersectionObserver(
            (entries) => setOnScreen(entries[entries.length - 1].isIntersecting),
            { rootMargin: margin },
        )

        observer.observe(ref.current)

        return () => observer.disconnect()
    }, [ref, margin])

    return onScreen
}
