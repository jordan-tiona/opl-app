import { Tab, Tabs } from '@mui/material'
import { styled } from '@mui/material/styles'

export const TabStrip = styled(Tabs, {
    shouldForwardProp: (prop) => prop !== 'fullWidth',
})<{ fullWidth: boolean }>(({ theme, fullWidth }) => ({
    marginBottom: theme.spacing(2.5),
    padding: theme.spacing(0.5),
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: 16,
    backgroundColor: theme.palette.background.paper,
    // The selected tab is filled in instead
    '& .MuiTabs-indicator': { display: 'none' },
    [theme.breakpoints.up('md')]: { width: fullWidth ? undefined : 'fit-content' },
}))

export const PageTab = styled(Tab)(({ theme }) => ({
    minWidth: 0,
    padding: theme.spacing(1.5, 1),
    borderRadius: 12,
    fontWeight: 700,
    '&.Mui-selected': {
        backgroundColor: theme.palette.text.primary,
        color: theme.palette.background.default,
    },
    '&.Mui-focusVisible': { outlineOffset: -3 },
    [theme.breakpoints.up('md')]: { minWidth: 140 },
}))
