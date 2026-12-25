import { Link } from '@mui/material'
import { styled } from '@mui/material/styles'

export const Page = styled('div')({
    display: 'flex',
    flexDirection: 'column',
    minHeight: '100dvh',
})

export const Header = styled('header')(({ theme }) => ({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(1),
    width: '100%',
    maxWidth: 1120,
    margin: '0 auto',
    padding: theme.spacing(1, 2, 0),
    [theme.breakpoints.up('md')]: { padding: theme.spacing(2, 4, 0) },
}))

export const LogoLink = styled(Link)({
    display: 'flex',
    minWidth: 0,
}) as typeof Link

export const Logo = styled('img')(({ theme }) => ({
    height: 40,
    // Gives way to the demo's two buttons on the narrowest phones
    minWidth: 0,
    objectFit: 'contain',
    [theme.breakpoints.up('md')]: { height: 56 },
}))

export const Content = styled('main')({ flexGrow: 1 })

export const Footer = styled('footer')(({ theme }) => ({
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: theme.spacing(1.5),
    padding: theme.spacing(3, 2, 5),
    color: theme.palette.text.secondary,
}))

export const FooterLink = styled(Link)(({ theme }) => ({
    display: 'inline-flex',
    alignItems: 'center',
    minHeight: 48,
    padding: theme.spacing(0, 1),
    color: 'inherit',
    fontWeight: 700,
    '&[aria-current]': { color: theme.palette.text.primary },
})) as typeof Link

export const SignIn = styled('div')<{ focused: boolean }>(({ theme, focused }) => ({
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    minHeight: 48,
    padding: theme.spacing(0, 1),
    borderRadius: 12,
    outline: focused ? '3px solid' : undefined,
    '&:hover': { textDecoration: 'underline', textUnderlineOffset: 3 },
}))

/** Lies unseen over our text, and takes the click */
export const GoogleButton = styled('div')({
    position: 'absolute',
    inset: 0,
    overflow: 'hidden',
    opacity: 0,
    '& iframe': { width: '100% !important', height: '100% !important' },
})
