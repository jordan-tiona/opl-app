import CssBaseline from '@mui/material/CssBaseline'
import LinearProgress from '@mui/material/LinearProgress'
import { ThemeProvider } from '@mui/material/styles'
import { GoogleOAuthProvider } from '@react-oauth/google'
import { QueryClient, QueryClientProvider, useIsFetching, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Links, Meta, Outlet, Scripts, ScrollRestoration, isRouteErrorResponse } from 'react-router'

import { AuthProvider, pageMeta, SnackbarProvider, useSnackbar } from '~/lib'
import { theme } from '~/theme'

import type { Route } from './+types/root'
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

    return (
        <LinearProgress
            sx={{
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                zIndex: (theme) => theme.zIndex.drawer + 2,
                height: 3,
            }}
        />
    )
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
    let message = 'Oops!'
    let details = 'An unexpected error occurred.'
    let stack: string | undefined

    if (isRouteErrorResponse(error)) {
        message = error.status === 404 ? '404' : 'Error'
        details =
            error.status === 404
                ? 'The requested page could not be found.'
                : error.statusText || details
    } else if (import.meta.env.DEV && error && error instanceof Error) {
        details = error.message
        stack = error.stack
    }

    return (
        <ThemeProvider theme={theme}>
            <CssBaseline />
            <main style={{ padding: '2rem', textAlign: 'center' }}>
                <h1>{message}</h1>
                <p>{details}</p>
                {stack && (
                    <pre
                        style={{
                            width: '100%',
                            padding: '1rem',
                            overflow: 'auto',
                            background: theme.palette.background.paper,
                            textAlign: 'left',
                        }}
                    >
                        <code>{stack}</code>
                    </pre>
                )}
            </main>
        </ThemeProvider>
    )
}

export default App
