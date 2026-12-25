import Button from '@mui/material/Button'
import CssBaseline from '@mui/material/CssBaseline'
import { ThemeProvider } from '@mui/material/styles'
import Typography from '@mui/material/Typography'
import { GoogleOAuthProvider } from '@react-oauth/google'
import { QueryClient, QueryClientProvider, useIsFetching, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Links, Meta, Outlet, Scripts, ScrollRestoration, isRouteErrorResponse } from 'react-router'

import { AuthProvider, pageMeta, SnackbarProvider, useSnackbar } from '~/lib'
import { theme } from '~/theme'

import type { Route } from './+types/root'
import { ErrorActions, ErrorPage, ErrorStack, LoadingBar } from './root.styles'
import './app.css'

// Pages without their own title use this one
export const meta: Route.MetaFunction = () => pageMeta('CSOPL - Colorado Springs One Pocket League')

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 1000 * 60 * 5, // 5 minutes
            retry: 1,
        },
    },
})

export const Layout: React.FC<{ children: React.ReactNode }> = ({
    children,
}: {
    children: React.ReactNode
}) => {
    return (
        <html lang="en">
            <head>
                <meta charSet="utf-8" />
                <meta content="width=device-width, initial-scale=1" name="viewport" />
                <link href="/favicon.svg" rel="icon" />
                <Meta />
                <Links />
            </head>
            <body>
                {children}
                <ScrollRestoration />
                <Scripts />
            </body>
        </html>
    )
}

const GlobalLoadingIndicator: React.FC = () => {
    const isFetching = useIsFetching()

    if (!isFetching) {
        return null
    }

    return <LoadingBar />
}

/**
 * Shows an error whenever a change fails (a delete refused, the server down), so nothing
 * fails silently. Pages that show their own message for a failure still do; theirs shows last.
 */
const MutationErrors: React.FC = () => {
    const client = useQueryClient()
    const { showSnackbar } = useSnackbar()

    useEffect(
        () =>
            client.getMutationCache().subscribe((event) => {
                if (event.type === 'updated' && event.action.type === 'error') {
                    const error = event.action.error

                    showSnackbar(error instanceof Error ? error.message : 'Something went wrong', 'error')
                }
            }),
        [client, showSnackbar],
    )

    return null
}

export const App: React.FC = () => {
    return (
        <GoogleOAuthProvider clientId={import.meta.env.VITE_OPL_CLIENT_ID}>
            <QueryClientProvider client={queryClient}>
                <ThemeProvider theme={theme}>
                    <CssBaseline />
                    <GlobalLoadingIndicator />
                    <SnackbarProvider>
                        <MutationErrors />
                        <AuthProvider>
                            <Outlet />
                        </AuthProvider>
                    </SnackbarProvider>
                </ThemeProvider>
            </QueryClientProvider>
        </GoogleOAuthProvider>
    )
}

export const ErrorBoundary: React.FC<Route.ErrorBoundaryProps> = ({
    error,
}: Route.ErrorBoundaryProps) => {
    const isMissing = isRouteErrorResponse(error) && error.status === 404
    const devError = import.meta.env.DEV && error instanceof Error ? error : null

    return (
        <ThemeProvider theme={theme}>
            <CssBaseline />
            <ErrorPage>
                <img alt="CSOPL" height={72} src="/img/csopl-logo-transparent.svg" />
                <Typography component="h1" sx={{ mt: 4, mb: 1 }} variant="h3">
                    {isMissing ? 'Page Not Found' : 'Something Went Wrong'}
                </Typography>
                <Typography color="text.secondary" sx={{ maxWidth: 420, mb: 3 }}>
                    {isMissing
                        ? "This page doesn't exist. The link may be old or mistyped."
                        : (devError?.message ??
                          'Try loading the page again. If it keeps happening, let the league know.')}
                </Typography>
                <ErrorActions>
                    {!isMissing && (
                        <Button
                            size="large"
                            variant="contained"
                            onClick={() => window.location.reload()}
                        >
                            Reload Page
                        </Button>
                    )}
                    {/* Loads the site afresh, in case the app itself is what broke */}
                    <Button
                        href="/"
                        size="large"
                        variant={isMissing ? 'contained' : 'outlined'}
                    >
                        Go to the League Site
                    </Button>
                </ErrorActions>
                {devError && (
                    <ErrorStack>
                        <code>{devError.stack}</code>
                    </ErrorStack>
                )}
            </ErrorPage>
        </ThemeProvider>
    )
}

export default App
