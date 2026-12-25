import { PageTab, TabStrip } from './page-tabs.styles'

interface PageTabsProps<T extends string> {
    value: T
    tabs: { value: T; label: string }[]
    onChange: (next: T) => void
    /** What a screen reader calls them, when the page's title doesn't say it */
    label?: string
    /** Fills the width on a desktop too */
    fullWidth?: boolean
}

/** The tabs under a page's title. They fill the width on a phone. */
export const PageTabs = <T extends string>({
    value,
    tabs,
    onChange,
    label,
    fullWidth = false,
}: PageTabsProps<T>): React.ReactElement => (
    <TabStrip
        aria-label={label}
        fullWidth={fullWidth}
        value={value}
        variant="fullWidth"
        onChange={(_, next: T) => onChange(next)}
    >
        {tabs.map((t) => (
            <PageTab key={t.value} label={t.label} value={t.value} />
        ))}
    </TabStrip>
)
