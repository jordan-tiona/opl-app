import { Alert, Backdrop, Box, Button, CircularProgress, Typography } from '@mui/material'
import { useGoogleOAuth } from '@react-oauth/google'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link as RouterLink, Outlet, useLocation, useNavigate } from 'react-router'

import { appHome, DEMO_MODE, JOIN_OPEN, takeReturnPath, useAuth, type User, useSnackbar } from '~/lib'

import {
    Content,
    Footer,
    FooterLink,
    GoogleButton,
    Header,
    Logo,
    LogoLink,
    Page,
    SignIn,
} from './public-layout.styles'

const isInAppBrowser = () => {
    if (typeof navigator === 'undefined') {return false}

    return /FBAN|FBAV|Instagram|FB_IAB/.test(navigator.userAgent)
}

const footerLinks = [
    { label: 'About CSOPL', path: '/about' },
    { label: 'Help', path: '/help' },
    ...(JOIN_OPEN ? [{ label: 'Join CSOPL', path: '/join' }] : []),
]

const InAppBrowserBanner: React.FC = () => {
    const [copied, setCopied] = useState(false)
    const url = window.location.href

    // Android: intent:// URL opens the page directly in Chrome
    const isAndroid = /Android/i.test(navigator.userAgent)
    const intentUrl = isAndroid
        ? `intent://${url.replace(/^https?:\/\//, '')}#Intent;scheme=https;action=android.intent.action.VIEW;end`
        : null

    const handleCopy = () => {
        navigator.clipboard.writeText(url).then(() => {
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
        })
    }

    return (
        <Alert
            action={
                intentUrl ? (
                    <Button color="inherit" component="a" href={intentUrl} size="small">
                        Open in Browser
                    </Button>
                ) : (
                    <Button color="inherit" size="small" onClick={handleCopy}>
                        {copied ? 'Copied!' : 'Copy Link'}
                    </Button>
                )
            }
            severity="warning"
            sx={{ borderRadius: 0 }}
        >
            Sign-in doesn't work inside Facebook or Instagram.{' '}
            {intentUrl ? 'Tap to open in your browser.' : 'Copy the link and paste it into Safari or Chrome.'}
        </Alert>
    )
}

/**
 * Google only signs people in from its own button, so that lies unseen over our text and takes
 * the click. Our text is hidden from screen readers, which read Google's button instead.
 */
const PlayerSignIn: React.FC<{ googleRef: React.RefObject<HTMLDivElement | null> }> = ({ googleRef }) => {
    const [focused, setFocused] = useState(false)

    // Google's button is in a frame, so all this page can tell is that focus left it for there
    useEffect(() => {
        const handleBlur = () => setFocused(!!googleRef.current?.contains(document.activeElement))
        const handleFocus = () => setFocused(false)

        window.addEventListener('blur', handleBlur)
        window.addEventListener('focus', handleFocus)

        return () => {
            window.removeEventListener('blur', handleBlur)
            window.removeEventListener('focus', handleFocus)
        }
    }, [googleRef])

    return (
        <SignIn focused={focused}>
            <Typography aria-hidden component="span" fontWeight={700}>
                Player Sign In
            </Typography>
            <GoogleButton ref={googleRef} />
        </SignIn>
    )
}

export const PublicLayout: React.FC = () => {
    const [demoLoading, setDemoLoading] = useState(false)
    const navigate = useNavigate()
    const { pathname } = useLocation()
    const { user, login, demoLogin } = useAuth()
    const { showSnackbar } = useSnackbar()
    const { clientId, scriptLoadedSuccessfully } = useGoogleOAuth()
    const headerGoogleRef = useRef<HTMLDivElement>(null)
    const footerGoogleRef = useRef<HTMLDivElement>(null)

    const openApp = useCallback(
        (result: { success: boolean; user?: User; error?: string }) => {
            if (result.success && result.user) {
                navigate(takeReturnPath() ?? appHome(result.user).path)
            } else if (result.error) {
                showSnackbar(result.error, 'error')
            }
        },
        [navigate, showSnackbar],
    )

    const handleDemoLogin = async (role: 'admin' | 'player') => {
        setDemoLoading(true)

        try {
            openApp(await demoLogin(role))
        } finally {
            setDemoLoading(false)
        }
    }

    useEffect(() => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const google = (window as any).google

        if (!google?.accounts?.id || user || DEMO_MODE) {
            return
        }

        google.accounts.id.initialize({
            client_id: clientId,
            callback: async (response: { credential: string }) => {
                openApp(await login({ credential: response.credential }))
            },
        })

        for (const ref of [headerGoogleRef, footerGoogleRef]) {
            if (ref.current) {
                google.accounts.id.renderButton(ref.current, {
                    type: 'standard',
                    size: 'large',
                    width: 250,
                })
            }
        }
    }, [clientId, scriptLoadedSuccessfully, login, openApp, user])

    const renderAccount = () => {
        if (user) {
            const { label, path } = appHome(user)

            return (
                <Button component={RouterLink} to={path} variant="outlined">
                    {label}
                </Button>
            )
        }

        if (DEMO_MODE) {
            return (
                <Box sx={{ display: 'flex', flexShrink: 0, gap: 1 }}>
                    <Button sx={{ px: 1.25 }} variant="outlined" onClick={() => handleDemoLogin('admin')}>
                        Try Admin
                    </Button>
                    <Button sx={{ px: 1.25 }} variant="outlined" onClick={() => handleDemoLogin('player')}>
                        Try Player
                    </Button>
                </Box>
            )
        }

        return <PlayerSignIn googleRef={headerGoogleRef} />
    }

    return (
        <Page>
            {isInAppBrowser() && !user && <InAppBrowserBanner />}
            <Header>
                <LogoLink component={RouterLink} to="/">
                    <Logo alt="CSOPL" src="/img/csopl-logo-transparent.svg" />
                </LogoLink>
                {renderAccount()}
            </Header>

            <Content>
                <Outlet />
            </Content>

            <Footer>
                {footerLinks.map(({ label, path }) => (
                    <FooterLink
                        aria-current={pathname === path ? 'page' : undefined}
                        component={RouterLink}
                        key={path}
                        to={path}
                        underline="hover"
                    >
                        {label}
                    </FooterLink>
                ))}
                {!user && !DEMO_MODE && <PlayerSignIn googleRef={footerGoogleRef} />}
            </Footer>

            <Backdrop
                open={demoLoading}
                sx={{ zIndex: (theme) => theme.zIndex.modal + 1, flexDirection: 'column', gap: 2 }}
            >
                <CircularProgress color="inherit" />
                <Typography color="inherit" variant="h6">
                    Starting demo server...
                </Typography>
                <Typography color="inherit" variant="body2">
                    This may take a few seconds on first visit
                </Typography>
            </Backdrop>
        </Page>
    )
}

export default PublicLayout
