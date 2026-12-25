import { Alert, Box, CircularProgress, Typography } from '@mui/material'
import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'

import { DEMO_MODE, isAdminPath, saveReturnPath, useAuth } from '~/lib'

import { BottomTabs } from './bottom-tabs'
import { MoreSheet } from './more-sheet'
import { RulesDialog } from './rules-dialog'
import { Sidebar } from './sidebar'

export const AuthLayout: React.FC = () => {
    const [moreOpen, setMoreOpen] = useState(false)
    const { user, loading } = useAuth()
    const location = useLocation()

    useEffect(() => {
        if (!loading && !user) {
            saveReturnPath(location.pathname + location.search)
        }
    }, [loading, user, location])

    if (loading) {
        return (
            <Box
                sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    alignItems: 'center',
                    minHeight: '100vh',
                    gap: 2,
                }}
            >
                <CircularProgress />
                {DEMO_MODE && (
                    <>
                        <Typography color="text.secondary" variant="h6">
                            Starting demo server...
                        </Typography>
                        <Typography color="text.secondary" variant="body2">
                            This may take a few seconds on first visit
                        </Typography>
                    </>
                )}
            </Box>
        )
    }

    if (!user) {
        return <Navigate replace to="/login" />
    }

    // Redirect non-admin users away from admin routes
    if (!user.is_admin && isAdminPath(location.pathname)) {
        return <Navigate replace to="/profile" />
    }

    return (
        <Box sx={{ display: 'flex' }}>
            <Sidebar />

            <Box
                sx={{
                    flexGrow: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    minWidth: 0,
                    minHeight: '100dvh',
                    // The scoreboard covers these on a phone, so Tab shouldn't reach them
                    '&:has([data-scoreboard]) > header, &:has([data-scoreboard]) > nav': {
                        visibility: { xs: 'hidden', md: 'visible' },
                    },
                }}
            >
                <Box
                    component="header"
                    sx={{
                        display: { xs: 'flex', md: 'none' },
                        alignItems: 'center',
                        minHeight: 56,
                        px: 2,
                        pt: 1,
                    }}
                >
                    <Box
                        alt="CSOPL"
                        component="img"
                        src="/img/csopl-logo-transparent.svg"
                        sx={{ height: 40 }}
                    />
                </Box>

                {DEMO_MODE && (
                    <Alert severity="info" sx={{ borderRadius: 0 }}>
                        You're viewing a demo — data is read-only
                    </Alert>
                )}

                <Box component="main" sx={{ flexGrow: 1, p: { xs: 2, md: 3 } }}>
                    <Outlet />
                </Box>
                <BottomTabs onMore={() => setMoreOpen(true)} />
                <MoreSheet open={moreOpen} onClose={() => setMoreOpen(false)} />
                <RulesDialog />
            </Box>
        </Box>
    )
}

export default AuthLayout
