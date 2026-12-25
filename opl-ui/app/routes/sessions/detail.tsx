import { Alert, Box, Button, Chip, CircularProgress, Stack, Typography } from '@mui/material'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'

import {
    DeleteConfirmDialog,
    DetailGrid,
    DetailHeader,
    PageTabs,
    SectionCard,
    WidePage,
} from '~/components/common'
import { DivisionMatches, ScheduleRoundRobinDialog } from '~/components/divisions'
import { ClockIcon } from '~/components/icons'
import { BuyInList, type SessionEdits, SessionForm } from '~/components/sessions'
import { DivisionStandings, NoStandings, PastStandings } from '~/components/standings'
import { formatSessionDates, hasEdits, useAuth, useSnackbar, useUrlTab } from '~/lib'
import {
    useDeleteSession,
    useDivisions,
    useSession,
    useSessionStandings,
} from '~/lib/react-query'

const TABS = ['details', 'matches', 'buy-ins'] as const

export const SessionDetailPage: React.FC = () => {
    const sessionId = Number(useParams().id)
    const navigate = useNavigate()
    const { user } = useAuth()
    const { showSnackbar } = useSnackbar()
    const { data: session, isLoading, error } = useSession(sessionId)
    const { data: allDivisions } = useDivisions()
    // Once a session has ended, show who played in it, even in divisions deleted since
    const { data: finalStandings } = useSessionStandings(session?.active === false ? sessionId : 0)
    const deleteSession = useDeleteSession()
    const [tab, setTab] = useUrlTab(TABS)
    const [edits, setEdits] = useState<SessionEdits>({})
    const [chosenId, setChosenId] = useState<number | null>(null)
    const [open, setOpen] = useState<'schedule' | 'delete' | null>(null)

    if (isLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                <CircularProgress />
            </Box>
        )
    }

    if (error) {
        return <Alert severity="error">Failed to load session: {error.message}</Alert>
    }

    if (!session) {
        return <Alert severity="warning">Session not found</Alert>
    }

    const divisions = allDivisions?.filter((d) => session.division_ids.includes(d.division_id)) ?? []
    const hasEnded = !session.active && !!finalStandings?.length
    const matchDivisions = hasEnded
        ? finalStandings.map((d) => ({ division_id: d.division_id, name: d.division_name }))
        : divisions
    const matchDivision =
        matchDivisions.find((d) => d.division_id === chosenId) ?? matchDivisions.at(0)
    const hasBuyIns = session.active && session.dues > 0
    // A link to it can outlast the session
    const shownTab = tab === 'buy-ins' && !hasBuyIns ? 'details' : tab
    const close = () => setOpen(null)

    const handleDelete = async () => {
        try {
            await deleteSession.mutateAsync(sessionId)
            navigate('/sessions')
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to delete session', 'error')
            close()
        }
    }

    const matches = (
        <>
            {matchDivisions.length > 1 && (
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2.5 }}>
                    {matchDivisions.map((d) => {
                        const isShown = d.division_id === matchDivision?.division_id

                        return (
                            <Chip
                                clickable
                                aria-pressed={isShown}
                                color={isShown ? 'primary' : 'default'}
                                key={d.division_id}
                                label={d.name}
                                sx={{ height: 44, px: 0.5, borderRadius: 3 }}
                                variant={isShown ? 'filled' : 'outlined'}
                                onClick={() => setChosenId(d.division_id)}
                            />
                        )
                    })}
                </Box>
            )}
            {matchDivision ? (
                <DivisionMatches
                    divisionId={matchDivision.division_id}
                    session={session}
                    subtitle={matchDivision.name}
                />
            ) : (
                <NoStandings>
                    Choose the divisions for this session on the Details tab, then save.
                </NoStandings>
            )}
        </>
    )

    const standings = (
        <section>
            <Box
                sx={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1,
                    mb: 1.5,
                }}
            >
                <Typography component="h2" variant="h5">
                    {hasEnded ? 'Final Standings' : 'Standings'}
                </Typography>
                {!hasEnded && (
                    <Button
                        // It schedules what's saved, which may not be what the form shows
                        disabled={divisions.length === 0 || hasEdits(session, edits)}
                        startIcon={<ClockIcon />}
                        sx={{ minHeight: 44 }}
                        variant="outlined"
                        onClick={() => setOpen('schedule')}
                    >
                        Schedule Round Robin
                    </Button>
                )}
            </Box>
            {hasEnded ? (
                <PastStandings session={session} />
            ) : divisions.length === 0 ? (
                <NoStandings>Choose the divisions for this session, then save.</NoStandings>
            ) : (
                <Stack spacing={2.5}>
                    {divisions.map((d) => (
                        <div key={d.division_id}>
                            <Typography component="h3" sx={{ mb: 1 }} variant="h6">
                                {d.name}
                            </Typography>
                            <DivisionStandings
                                backLabel={session.name}
                                divisionId={d.division_id}
                                sessionId={sessionId}
                            />
                        </div>
                    ))}
                </Stack>
            )}
        </section>
    )

    return (
        <WidePage>
            <DetailHeader
                deleteLabel="Delete session"
                fallback="/sessions"
                subtitle={formatSessionDates(session)}
                title={session.name}
                onDelete={user?.is_admin ? () => setOpen('delete') : undefined}
            />
            <PageTabs
                label={session.name}
                tabs={[
                    { value: 'details', label: 'Details' },
                    { value: 'matches', label: 'Matches' },
                    ...(hasBuyIns ? [{ value: 'buy-ins' as const, label: 'Buy-Ins' }] : []),
                ]}
                value={shownTab}
                onChange={setTab}
            />

            {shownTab === 'buy-ins' ? (
                <BuyInList sessionId={sessionId} />
            ) : shownTab === 'matches' ? (
                matches
            ) : (
                <DetailGrid>
                    <SectionCard component="section">
                        <Typography component="h2" sx={{ mb: 2 }} variant="h5">
                            Session Details
                        </Typography>
                        <SessionForm
                            edits={edits}
                            session={session}
                            onEdit={(changes) => setEdits((prev) => ({ ...prev, ...changes }))}
                            // The API can write them differently, so they'd still look unsaved.
                            // Anything typed since is kept.
                            onSaved={(saved) => setEdits((prev) => (prev === saved ? {} : prev))}
                        />
                    </SectionCard>
                    {standings}
                </DetailGrid>
            )}

            {open === 'schedule' && (
                <ScheduleRoundRobinDialog
                    divisions={divisions}
                    sessionEnd={session.end_date}
                    sessionId={sessionId}
                    sessionStart={session.start_date}
                    onClose={close}
                />
            )}
            <DeleteConfirmDialog
                description="Its unplayed matches will be deleted too. Played ones stay in players' history, but its standings are no longer shown. To end a session and keep its standings, turn off Active instead."
                isPending={deleteSession.isPending}
                open={open === 'delete'}
                title={`Delete ${session.name}?`}
                onClose={close}
                onConfirm={handleDelete}
            />
        </WidePage>
    )
}

export default SessionDetailPage
