import { Alert, Button, Card, CircularProgress, Typography } from '@mui/material'
import { useSearchParams } from 'react-router'

import { ReadingPage } from '~/components/common'
import { type EmailPreference, pageMeta } from '~/lib'
import { useEmailPreference, useSetEmailPreference } from '~/lib/react-query'

import type { Route } from './+types/unsubscribe'

export const meta: Route.MetaFunction = () => pageMeta('Email Settings - CSOPL')

const DESCRIPTIONS: Record<EmailPreference['kind'], string> = {
    notifications: 'emails about your schedule, match chats, scores and league announcements',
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
                    settings on your account page after signing in.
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
                        ' You can always read them under Messages on the site.'}
                </Typography>
                <Button
                    disabled={setPreference.isPending}
                    size="large"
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
        <ReadingPage title="Email Settings">
            <Card sx={{ mt: 2, p: { xs: 2, md: 3 }, borderRadius: 5.5 }}>{renderContent()}</Card>
        </ReadingPage>
    )
}

export default UnsubscribePage
