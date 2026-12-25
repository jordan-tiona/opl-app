import { ButtonBase, Drawer } from '@mui/material'
import { styled } from '@mui/material/styles'

/** Comes up from the bottom of the screen */
export const Sheet = styled(Drawer)(({ theme }) => ({
    '& .MuiDrawer-paper': {
        padding: theme.spacing(2.5, 2, 0),
        paddingBottom: 'calc(20px + env(safe-area-inset-bottom))',
        border: `1px solid ${theme.palette.divider}`,
        borderBottom: 0,
        borderRadius: '24px 24px 0 0',
    },
}))

export const SheetItem = styled(ButtonBase)(({ theme }) => ({
    display: 'flex',
    justifyContent: 'flex-start',
    gap: theme.spacing(2),
    width: '100%',
    minHeight: 54,
    padding: theme.spacing(0, 1),
    borderTop: `1px solid ${theme.palette.divider}`,
    fontFamily: 'inherit',
    fontSize: '1rem',
    fontWeight: 600,
    textAlign: 'left',
    '&[aria-current] .MuiSvgIcon-root': { color: theme.palette.primary.main },
})) as typeof ButtonBase
