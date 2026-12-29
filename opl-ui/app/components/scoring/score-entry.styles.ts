import { Button, Stack } from '@mui/material'
import { styled } from '@mui/material/styles'

/** A button in the bar at the top, wide enough for a thumb */
export const BarButton = styled(Button)(({ theme }) => ({
    flexShrink: 0,
    minWidth: 52,
    minHeight: 52,
    paddingLeft: theme.spacing(1.5),
    paddingRight: theme.spacing(1.5),
    // Filled in while it's on
    '&[aria-pressed="true"], &[aria-pressed="true"]:hover': {
        backgroundColor: theme.palette.text.primary,
        color: theme.palette.background.default,
    },
}))

/** One with only an icon */
export const BarIconButton = styled(BarButton)({
    paddingLeft: 0,
    paddingRight: 0,
})

/** Left out on the smallest phones, where there's no room for it between the buttons */
export const FixHint = styled('span')({
    '@media (max-width: 374px)': { display: 'none' },
})

/** One for each player, side by side */
export const LagButtons = styled('div')(({ theme }) => ({
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: theme.spacing(1.5),
    '& > button': { overflowWrap: 'anywhere' },
}))

/** Everything on the screen for checking the games before sending them */
export const CheckGames = styled(Stack)(({ theme }) => ({
    padding: theme.spacing(2.25),
    paddingTop: 'max(24px, env(safe-area-inset-top))',
}))
