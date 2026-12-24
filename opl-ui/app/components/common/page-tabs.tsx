import { Tab, Tabs } from '@mui/material'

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
    <Tabs
        aria-label={label}
        slotProps={{ indicator: { sx: { display: 'none' } } }}
        sx={{
            width: fullWidth ? undefined : { md: 'fit-content' },
            mb: 2.5,
            p: 0.5,
            border: 1,
            borderColor: 'divider',
            borderRadius: 4,
            bgcolor: 'background.paper',
        }}
        value={value}
        variant="fullWidth"
        onChange={(_, next: T) => onChange(next)}
    >
        {tabs.map((t) => (
            <Tab
                key={t.value}
                label={t.label}
                sx={{
                    minWidth: { xs: 0, md: 140 },
                    px: 1,
                    borderRadius: 3,
                    fontWeight: 700,
                    '&.Mui-selected': { bgcolor: 'text.primary', color: 'background.default' },
                    '&.Mui-focusVisible': { outlineOffset: -3 },
                }}
                value={t.value}
            />
        ))}
    </Tabs>
)
