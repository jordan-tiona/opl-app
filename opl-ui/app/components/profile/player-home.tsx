import { Alert, Box, Card, CircularProgress, Link, Stack, Typography } from '@mui/material'
import { useState } from 'react'
import { Link as RouterLink } from 'react-router'

import { PaymentDialog } from '~/components/matches'
import { MatchChatDialog } from '~/components/messages'
import {
    countWins,
    describeResult,
    formatWeekStart,
    getCurrentWeek,
    getWeekNumber,
    getWeights,
    groupHomeMatches,
    isChatOpen,
    type Match,
    type Player,
    useHelpHint,
} from '~/lib'
import {
    useAllPlayers,
    useGames,
    useMatchChats,
    useMatches,
    usePlayerPayments,
    useSessions,
} from '~/lib/react-query'

import { HomeMatchCard } from './home-match-card'
import { HomeMatchList, type HomeMatchRow } from './home-match-list'
import { SeasonStrip } from './season-strip'
import { useSeason } from './use-season'

/** How many matches the short lists show */
const LIST_LENGTH = 2

interface PlayerHomeProps {
    player: Player
    isOwn: boolean
    pathTo: (path: string, params?: Record<string, string>) => string
}

/** What a player needs this week, then how their season is going. */
export const PlayerHome: React.FC<PlayerHomeProps> = ({ player, isOwn, pathTo }) => {
    const playerId = player.player_id
    const helpHint = useHelpHint()
    const [paying, setPaying] = useState<Match | null>(null)
    const [chatting, setChatting] = useState<Match | null>(null)
    const { data: players, isLoading: playersLoading } = useAllPlayers()
    const { data: matches, isLoading: matchesLoading } = useMatches({ player_id: playerId })
    const { data: payments, isLoading: paymentsLoading } = usePlayerPayments(playerId)
    const { data: games } = useGames({ player_id: playerId })
    const { data: chats } = useMatchChats()
    const { data: sessions } = useSessions({ include_deleted: true })
    const { session, division, season } = useSeason(playerId)

    const myPayments = payments?.filter((p) => p.player_id === playerId) ?? []
    const { needsYou, thisWeek, next, played, comingUp } = groupHomeMatches(
        matches ?? [],
        myPayments,
    )

    const sessionOf = (match: Match) => sessions?.find((s) => s.session_id === match.session_id)
    const duesFor = (match: Match) => sessionOf(match)?.dues ?? 10
    const paymentFor = (match: Match) => myPayments.find((p) => p.match_id === match.match_id)
    const opponentOf = (match: Match) => {
        const id = match.player1_id === playerId ? match.player2_id : match.player1_id

        return (
            players?.find((p) => p.player_id === id) ?? { first_name: 'Player', last_name: `#${id}` }
        )
    }
    const nameOf = (match: Match) => {
        const { first_name, last_name } = opponentOf(match)

        return `${first_name} ${last_name}`
    }
    /** "Week 5", or for a session without a start date, "Dec 14" */
    const weekOf = (match: Match) => {
        const number = getWeekNumber(match.scheduled_date, sessionOf(match))

        return number ? `Week ${number}` : formatWeekStart(match.scheduled_date)
    }

    const week = getCurrentWeek(session)

    const renderCard = (match: Match, kind: 'full' | 'small' | 'next', label: string) => (
        <HomeMatchCard
            dues={duesFor(match)}
            games={games}
            isOwn={isOwn}
            key={match.match_id}
            kind={kind}
            label={label}
            match={match}
            myPayment={paymentFor(match)}
            opponent={opponentOf(match)}
            playerId={playerId}
            unread={chats?.find((c) => c.match_id === match.match_id)?.unread_count ?? 0}
            onChat={setChatting}
            onPay={setPaying}
        />
    )

    const playedRow = (match: Match): HomeMatchRow => {
        const matchGames = games?.filter((g) => g.match_id === match.match_id) ?? []
        const detail = match.completed
            ? matchGames.length > 0
                ? describeResult(countWins(matchGames, playerId))
                : `You ${match.winner_id === playerId ? 'won' : 'lost'}`
            : match.score_status === 'confirmed' && !match.incompleted
              ? 'Waiting for dues to be confirmed'
              : match.score_status === 'disputed' && !match.incompleted
                ? 'The admin is settling the score'
                : match.dispute_outcome === 'voided'
                  ? 'Voided'
                  : 'Not played'

        return {
            id: match.match_id,
            week: weekOf(match),
            title: nameOf(match),
            detail,
            done: match.completed,
        }
    }

    const upcomingRow = (match: Match): HomeMatchRow =>
        match.is_bye
            ? { id: match.match_id, week: weekOf(match), title: 'Bye week', detail: 'No match' }
            : {
                  id: match.match_id,
                  week: weekOf(match),
                  title: nameOf(match),
                  detail: `Weight ${getWeights(match, playerId).join(':')}`,
                  onMessage: isChatOpen(match) ? () => setChatting(match) : undefined,
              }

    const playable = thisWeek.filter((m) => !m.is_bye)

    const renderNoMatch = () => (
        <>
            <Card component="section" sx={{ p: { xs: 2.25, sm: 3 }, borderRadius: 6.5 }}>
                <Typography component="h2" variant="h4">
                    {thisWeek.length > 0 ? 'You have a bye this week' : 'No match this week'}
                </Typography>
                {!next && (
                    <Typography color="text.secondary" sx={{ mt: 1 }}>
                        Your next match shows here once it's scheduled.
                    </Typography>
                )}
            </Card>
            {next && renderCard(next, 'next', 'Your next match')}
        </>
    )

    return (
        <>
            {paying && (
                <PaymentDialog
                    open
                    currentPlayer={player}
                    dues={duesFor(paying)}
                    match={paying}
                    opponentName={nameOf(paying)}
                    onClose={() => setPaying(null)}
                />
            )}
            {chatting && (
                <MatchChatDialog matchId={chatting.match_id} onClose={() => setChatting(null)} />
            )}

            <Box sx={{ mb: 2.5 }}>
                <Typography component="h1" variant="h4">
                    {week ? `Week ${week}` : 'Home'}
                </Typography>
                <Typography color="text.secondary">
                    {division && `${division.name} · `}
                    {player.first_name} {player.last_name}
                </Typography>
            </Box>

            {helpHint.show && isOwn && (
                <Alert severity="info" sx={{ mb: 2.5 }} onClose={helpHint.dismiss}>
                    New to the app?{' '}
                    <Link color="inherit" component={RouterLink} fontWeight={600} to="/help">
                        Here's how it works
                    </Link>
                    : scheduling, scores, dues and more.
                </Alert>
            )}

            <Box
                sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' },
                    alignItems: 'start',
                    gap: { xs: 2.5, lg: 3 },
                }}
            >
                <Stack spacing={2}>
                    {matchesLoading || playersLoading || paymentsLoading ? (
                        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
                            <CircularProgress />
                        </Box>
                    ) : (
                        <>
                            {needsYou.map((m) => renderCard(m, 'small', weekOf(m)))}
                            {playable.length > 0
                                ? playable.map((m) => renderCard(m, 'full', "This week's match"))
                                : renderNoMatch()}
                        </>
                    )}
                </Stack>

                <Stack spacing={2.5}>
                    <SeasonStrip
                        rating={player.rating}
                        ratingPath={pathTo('/profile/rating')}
                        season={season}
                    />
                    {!matchesLoading && !playersLoading && (
                        <>
                            <HomeMatchList
                                all={{
                                    path: pathTo('/profile/matches', { tab: 'played' }),
                                    label: 'See all played matches',
                                }}
                                empty="Matches show here after you've played them."
                                rows={played.slice(0, LIST_LENGTH).map(playedRow)}
                                title="Played"
                            />
                            <HomeMatchList
                                all={{
                                    path: pathTo('/profile/matches'),
                                    label: 'See all upcoming matches',
                                }}
                                empty="Nothing else is scheduled."
                                rows={comingUp.slice(0, LIST_LENGTH).map(upcomingRow)}
                                title="Coming Up"
                            />
                        </>
                    )}
                </Stack>
            </Box>
        </>
    )
}
