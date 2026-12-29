import { Alert, Box, Card, CircularProgress, Link, Stack, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router'

import {
    countWins,
    describeResult,
    getCurrentWeek,
    getWeights,
    groupHomeMatches,
    isChatOpen,
    type Match,
    type Player,
    useHelpHint,
} from '~/lib'

import { BuyInCard } from './buy-in-card'
import { HomeMatchCard } from './home-match-card'
import { HomeMatchList, type HomeMatchRow } from './home-match-list'
import { SeasonStrip } from './season-strip'
import { usePlayerMatches } from './use-player-matches'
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
    const data = usePlayerMatches(player)
    const { gamesOf, isLoading, nameOf, openChat, weekOf } = data
    const { session, division, season } = useSeason(playerId)
    const { needsYou, thisWeek, next, played, comingUp } = groupHomeMatches(
        data.matches,
        data.myPayments,
    )
    const week = getCurrentWeek(session)

    const renderCard = (match: Match, kind: 'full' | 'small' | 'next', label: string) => (
        <HomeMatchCard
            data={data}
            isOwn={isOwn}
            key={match.match_id}
            kind={kind}
            label={label}
            match={match}
            playerId={playerId}
        />
    )

    const playedRow = (match: Match): HomeMatchRow => {
        const matchGames = gamesOf(match)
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
                  onMessage: isChatOpen(match) ? () => openChat(match) : undefined,
              }

    const playedPath = pathTo('/profile/matches', { tab: 'played' })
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
            {data.dialogs}

            <Box sx={{ mb: 2.5 }}>
                <Typography component="h1" variant="h4">
                    {week ? `Week ${week}` : 'Home'}
                </Typography>
                <Typography color="text.secondary">
                    {division && `${division.name} · `}
                    {player.first_name} {player.last_name}
                </Typography>
            </Box>

            {isOwn && <BuyInCard player={player} />}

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
                    {isLoading ? (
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
                        paths={{
                            standings: '/standings',
                            played: playedPath,
                            rating: pathTo('/profile/rating'),
                        }}
                        rating={player.rating}
                        season={season}
                    />
                    {!isLoading && (
                        <>
                            <HomeMatchList
                                all={{
                                    path: playedPath,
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
