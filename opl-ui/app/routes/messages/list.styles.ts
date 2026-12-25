import { styled } from '@mui/material/styles'

/** The list next to the chat that's open, on a desktop */
export const SplitView = styled('div')<{ hasBanner: boolean }>(({ theme, hasBanner }) => ({
    display: 'grid',
    gridTemplateColumns: 'minmax(300px, 400px) minmax(0, 1fr)',
    // The whole page next to the sidebar, below the demo's banner
    height: hasBanner ? 'calc(100dvh - 50px)' : '100dvh',
    margin: theme.spacing(-3),
}))

export const ListPane = styled('div')(({ theme }) => ({
    padding: theme.spacing(3, 2),
    overflowY: 'auto',
    borderRight: `1px solid ${theme.palette.divider}`,
}))

export const ChatPane = styled('section')({
    minWidth: 0,
    minHeight: 0,
})

export const NoChat = styled('div')(({ theme }) => ({
    display: 'grid',
    placeItems: 'center',
    height: '100%',
    padding: theme.spacing(3),
}))
