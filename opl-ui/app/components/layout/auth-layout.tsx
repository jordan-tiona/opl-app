import { Alert, CircularProgress, Typography } from '@mui/material'
import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'

import { DEMO_MODE, isAdminPath, saveReturnPath, useAuth } from '~/lib'

import { Content, Frame, Logo, Page, PhoneHeader, Starting } from './auth-layout.styles'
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
            <Starting>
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
            </Starting>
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
        <Frame>
            <Sidebar />

            <Page>
                <PhoneHeader>
                    <Logo alt="CSOPL" src="/img/csopl-logo-transparent.svg" />
                </PhoneHeader>

                {DEMO_MODE && (
                    <Alert severity="info" sx={{ borderRadius: 0 }}>
                        You're viewing a demo — data is read-only
                    </Alert>
                )}

                <Content>
                    <Outlet />
                </Content>
                <BottomTabs onMore={() => setMoreOpen(true)} />
                <MoreSheet open={moreOpen} onClose={() => setMoreOpen(false)} />
                <RulesDialog />
            </Page>
        </Frame>
    )
}

export default AuthLayout
