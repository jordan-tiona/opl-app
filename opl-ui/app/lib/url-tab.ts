import { useSearchParams } from 'react-router'

/**
 * Which tab of a page is open, kept in the URL (`?tab=`) so reloading or coming back to the page
 * keeps it. The first tab is the default and leaves the URL clean.
 */
export const useUrlTab = <T extends string>(tabs: readonly T[]): [T, (next: T) => void] => {
    const [searchParams, setSearchParams] = useSearchParams()
    const tab = tabs.find((t) => t === searchParams.get('tab')) ?? tabs[0]
    const setTab = (next: T) =>
        setSearchParams(
            (prev) => {
                const params = new URLSearchParams(prev)

                if (next === tabs[0]) {
                    params.delete('tab')
                } else {
                    params.set('tab', next)
                }

                return params
            },
            { replace: true },
        )

    return [tab, setTab]
}
