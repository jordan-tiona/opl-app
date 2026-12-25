import { Alert, Box, Button, CircularProgress, Typography } from '@mui/material'
import { useState } from 'react'

import { CardGrid, PageHeader, WidePage } from '~/components/common'
import { AddIcon } from '~/components/icons'
import { AddSessionDialog, SessionCard } from '~/components/sessions'
import type { Session } from '~/lib'
import { useDivisions, useSessions } from '~/lib/react-query'

export const SessionsPage: React.FC = () => {
    const { data: sessions, error } = useSessions()
    const { data: divisions } = useDivisions()
    const [adding, setAdding] = useState(false)

    if (error) {
        return <Alert severity="error">Failed to load sessions: {error.message}</Alert>
    }

    const active = sessions?.filter((s) => s.active) ?? []
    const past = sessions?.filter((s) => !s.active) ?? []
    const getDivisionNames = ({ division_ids }: Session) =>
        division_ids.length > 0
            ? divisions
                  ?.filter((d) => division_ids.includes(d.division_id))
                  .map((d) => d.name)
                  .join(', ')
            : 'No divisions'

    const renderCards = (shown: Session[]) => (
        <CardGrid>
            {shown.map((session) => (
                <SessionCard
                    divisionNames={getDivisionNames(session)}
                    key={session.session_id}
                    session={session}
                />
            ))}
        </CardGrid>
    )

    return (
        <WidePage>
            <PageHeader>
                <Typography component="h1" variant="h4">
                    Sessions
                </Typography>
                <Button
                    startIcon={<AddIcon />}
                    sx={{ minHeight: 44 }}
                    variant="contained"
                    onClick={() => setAdding(true)}
                >
                    New Session
                </Button>
            </PageHeader>

            {!sessions ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                    <CircularProgress />
                </Box>
            ) : active.length > 0 ? (
                renderCards(active)
            ) : (
                <Typography color="text.secondary">
                    No active sessions. Create one to get started.
                </Typography>
            )}

            {past.length > 0 && (
                <>
                    <Typography component="h2" sx={{ mt: 4, mb: 1.5 }} variant="h5">
                        Past Sessions
                    </Typography>
                    {renderCards(past)}
                </>
            )}

            {adding && <AddSessionDialog onClose={() => setAdding(false)} />}
        </WidePage>
    )
}

export default SessionsPage
