import { Typography } from '@mui/material'

import { WidePage } from '~/components/common'
import {
    DivisionLeaders,
    LeagueTotals,
    NoShows,
    NotPlayed,
    PaymentsToConfirm,
    ScoresToSettle,
    TopRated,
    Unscheduled,
} from '~/components/dashboard'
import { formatWeekRange, getCurrentSession, getCurrentWeek } from '~/lib'
import {
    useAllPlayers,
    useDivisions,
    useMatchesNotPlayed,
    useMatchesToSettle,
    useNoShowCases,
    usePendingBuyIns,
    usePendingPayments,
    usePlayers,
    useSessions,
    useUnscheduledPlayers,
} from '~/lib/react-query'

import {
    LeadersArea,
    Panels,
    PaymentsArea,
    ScoresArea,
    TotalsArea,
    WaitingCard,
    WaitingCount,
    WaitingLabel,
    WaitingNav,
} from './dashboard.styles'

/** On a phone, how much is waiting, before scrolling to it. */
const Waiting: React.FC<{ to: string; count?: number; label: string }> = ({ to, count, label }) => (
    <WaitingCard href={to}>
        <WaitingCount>{count ?? '–'}</WaitingCount>
        <WaitingLabel>{label}</WaitingLabel>
    </WaitingCard>
)

export const Dashboard: React.FC = () => {
    const { data: players } = usePlayers()
    const { data: allPlayers } = useAllPlayers()
    const { data: divisions } = useDivisions()
    const { data: sessions } = useSessions({ active: true })
    const { data: matches } = useMatchesToSettle()
    const { data: noShows } = useNoShowCases()
    const { data: notPlayed } = useMatchesNotPlayed()
    const { data: unscheduled } = useUnscheduledPlayers()
    const { data: payments } = usePendingPayments()
    const { data: buyIns } = usePendingBuyIns()
    const unscheduledCount = new Set(unscheduled?.flatMap((group) => group.player_names)).size
    const week = getCurrentWeek(getCurrentSession(sessions ?? []))

    return (
        <WidePage>
            <Typography component="h1" variant="h4">
                Dashboard
            </Typography>
            <Typography color="text.secondary" sx={{ mb: 2.5 }}>
                {week && `Week ${week} · `}
                {formatWeekRange(new Date().toISOString())}
            </Typography>

            <WaitingNav aria-label="Waiting on you">
                {!!noShows?.length && (
                    <Waiting
                        count={noShows.length}
                        label={noShows.length === 1 ? 'no-show' : 'no-shows'}
                        to="#no-shows"
                    />
                )}
                {unscheduledCount > 0 && (
                    <Waiting
                        count={unscheduledCount}
                        label={unscheduledCount === 1 ? 'player without matches' : 'players without matches'}
                        to="#unscheduled"
                    />
                )}
                {!!notPlayed?.length && (
                    <Waiting
                        count={notPlayed.length}
                        label={notPlayed.length === 1 ? 'missing score' : 'missing scores'}
                        to="#not-played"
                    />
                )}
                <Waiting count={matches?.length} label="scores to settle" to="#scores" />
                <Waiting
                    count={payments && buyIns && payments.length + buyIns.length}
                    label="payments to confirm"
                    to="#payments"
                />
            </WaitingNav>

            <Panels>
                <ScoresArea>
                    <NoShows cases={noShows} players={allPlayers} />
                    <Unscheduled groups={unscheduled} />
                    <NotPlayed matches={notPlayed} players={allPlayers} />
                    <ScoresToSettle divisions={divisions} matches={matches} players={allPlayers} />
                </ScoresArea>
                <PaymentsArea>
                    <PaymentsToConfirm buyIns={buyIns} payments={payments} players={allPlayers} />
                </PaymentsArea>
                <LeadersArea>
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
                </LeadersArea>
                <TotalsArea>
                    {players && <LeagueTotals players={players} />}
                </TotalsArea>
            </Panels>
        </WidePage>
    )
}

export default Dashboard
