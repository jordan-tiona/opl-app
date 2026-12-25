import { Box, ButtonBase, Typography } from '@mui/material'

import {
    DivisionLeaders,
    LeagueTotals,
    PaymentsToConfirm,
    ScoresToSettle,
    TopRated,
} from '~/components/dashboard'
import { formatWeekRange, getCurrentSession, getCurrentWeek } from '~/lib'
import {
    useAllPlayers,
    useDivisions,
    useMatchesToSettle,
    usePendingPayments,
    usePlayers,
    useSessions,
} from '~/lib/react-query'

/** On a phone, how much is waiting, before scrolling to it. */
const Waiting: React.FC<{ to: string; count?: number; label: string }> = ({ to, count, label }) => (
    <ButtonBase
        href={to}
        sx={{
            flexDirection: 'column',
            alignItems: 'flex-start',
            justifyContent: 'flex-start',
            px: 1.75,
            py: 1.5,
            border: 1,
            borderColor: 'divider',
            borderRadius: 4.5,
            bgcolor: 'background.paper',
        }}
    >
        <Typography component="span" sx={{ fontSize: '3.4rem', lineHeight: 0.95 }} variant="h1">
            {count ?? '–'}
        </Typography>
        <Typography color="text.secondary" component="span" fontWeight={600}>
            {label}
        </Typography>
    </ButtonBase>
)

export const Dashboard: React.FC = () => {
    const { data: players } = usePlayers()
    const { data: allPlayers } = useAllPlayers()
    const { data: divisions } = useDivisions()
    const { data: sessions } = useSessions({ active: true })
    const { data: matches } = useMatchesToSettle()
    const { data: payments } = usePendingPayments()
    const week = getCurrentWeek(getCurrentSession(sessions ?? []))

    return (
        <Box sx={{ maxWidth: 1360 }}>
            <Typography component="h1" variant="h4">
                Dashboard
            </Typography>
            <Typography color="text.secondary" sx={{ mb: 2.5 }}>
                {week && `Week ${week} · `}
                {formatWeekRange(new Date().toISOString())}
            </Typography>

            <Box
                aria-label="Waiting on you"
                component="nav"
                sx={{
                    display: { xs: 'grid', md: 'none' },
                    gridTemplateColumns: '1fr 1fr',
                    gap: 1,
                    mb: 2.5,
                }}
            >
                <Waiting count={matches?.length} label="scores to settle" to="#scores" />
                <Waiting count={payments?.length} label="payments to confirm" to="#payments" />
            </Box>

            <Box
                sx={{
                    display: 'grid',
                    alignItems: 'start',
                    gap: 2.5,
                    gridTemplateAreas: {
                        xs: '"scores" "payments" "leaders" "totals"',
                        lg: '"scores payments" "scores totals" "leaders leaders"',
                    },
                    gridTemplateColumns: {
                        xs: 'minmax(0, 1fr)',
                        lg: 'minmax(0, 1.15fr) minmax(0, 1fr)',
                    },
                    // The totals stay right under the payments, however long the scores are
                    gridTemplateRows: { lg: 'auto 1fr auto' },
                }}
            >
                <Box sx={{ gridArea: 'scores' }}>
                    <ScoresToSettle divisions={divisions} matches={matches} players={allPlayers} />
                </Box>
                <Box sx={{ gridArea: 'payments' }}>
                    <PaymentsToConfirm payments={payments} players={allPlayers} />
                </Box>
                <Box
                    sx={{
                        gridArea: 'leaders',
                        display: 'grid',
                        alignItems: 'start',
                        gap: 2.5,
                        gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
                    }}
                >
                    {sessions?.flatMap((session) =>
                        divisions
                            ?.filter((d) => session.division_ids.includes(d.division_id))
                            .map((division) => (
                                <DivisionLeaders
                                    division={division}
                                    key={`${session.session_id}-${division.division_id}`}
                                    session={session}
                                />
                            )),
                    )}
                    {!!players?.length && <TopRated players={players} />}
                </Box>
                <Box sx={{ gridArea: 'totals' }}>
                    {players && <LeagueTotals players={players} />}
                </Box>
            </Box>
        </Box>
    )
}

export default Dashboard
