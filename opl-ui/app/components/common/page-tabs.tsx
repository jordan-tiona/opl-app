import { Tab, Tabs, useMediaQuery, useTheme } from '@mui/material'

import { lightBlue } from '~/theme'

interface PageTabsProps<T extends string> {
    value: T
    tabs: { value: T; label: string }[]
    onChange: (next: T) => void
}

/** The tabs under a page's title. They fill the width on a phone. */
export const PageTabs = <T extends string>({
    value,
    tabs,
    onChange,
}: PageTabsProps<T>): React.ReactElement => {
    const theme = useTheme()
    const isMobile = useMediaQuery(theme.breakpoints.down('md'))

    return (
        <Tabs
            sx={{
                mb: 3,
                borderBottom: 1,
                borderColor: 'divider',
                '& .Mui-selected': { color: `${lightBlue} !important` },
                '& .MuiTabs-indicator': { backgroundColor: lightBlue },
            }}
            value={value}
            variant={isMobile ? 'fullWidth' : 'standard'}
            onChange={(_, next: T) => onChange(next)}
        >
            {tabs.map((t) => (
                <Tab key={t.value} label={t.label} value={t.value} />
            ))}
        </Tabs>
    )
}
