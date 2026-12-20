import { Alert, Button, CircularProgress, Container, Paper, Typography } from '@mui/material'
import { useSearchParams } from 'react-router'

import { pageMeta } from '~/lib/meta'
import { useEmailPreference, useSetEmailPreference } from '~/lib/react-query'
import type { EmailPreference } from '~/lib/types'

import type { Route } from './+types/unsubscribe'

export const meta: Route.MetaFunction = () => pageMeta('Email Settings - CSOPL')

const DESCRIPTIONS: Record<EmailPreference['kind'], string> = {
    notifications: 'emails about match chats, scores and league announcements',
    reminders: 'match reminder emails',
}

/** Opened from the link at the bottom of emails, so it has to work without signing in. */
const UnsubscribePage: React.FC = () => {
    const [searchParams] = useSearchParams()
    const token = searchParams.get('token') ?? ''
    const { data: preference, isLoading, error } = useEmailPreference(token)
    const setPreference = useSetEmailPreference(token)

    const renderContent = () => {
        if (isLoading) {
            return <CircularProgress />
        }

        if (!preference) {
            return (
                <Alert severity="error">
                    {error?.message ?? "This link isn't valid"}. You can also change your email
                    settings on your profile after signing in.
                </Alert>
            )
        }

        const description = DESCRIPTIONS[preference.kind]

        return (
            <>
                <Typography sx={{ mb: 3 }} variant="body1">
                    {preference.subscribed
                        ? `You're getting ${description}.`
                        : `You won't get ${description} anymore.`}
                    {preference.kind === 'notifications' &&
                        ' Messages always show in the Message Center on the site.'}
                </Typography>
                <Button
                    disabled={setPreference.isPending}
                    variant={preference.subscribed ? 'contained' : 'outlined'}
                    onClick={() => setPreference.mutate(!preference.subscribed)}
                >
                    {preference.subscribed ? 'Stop These Emails' : 'Turn Them Back On'}
                </Button>
                {setPreference.error && (
                    <Alert severity="error" sx={{ mt: 2 }}>
                        {setPreference.error.message}
                    </Alert>
                )}
            </>
        )
    }

    return (
        <Container maxWidth="sm" sx={{ py: { xs: 4, md: 6 } }}>
            <Typography
                gutterBottom
                component="h1"
                sx={{ fontSize: { xs: '1.75rem', md: '2.5rem' } }}
                variant="h3"
            >
                Email Settings
            </Typography>
            <Paper sx={{ p: 4 }}>{renderContent()}</Paper>
        </Container>
    )
}

export default UnsubscribePage
