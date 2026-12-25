import { Card, Stack, Typography } from '@mui/material'

import { WeightBoard } from '~/components/common'
import {
    canReportNoShow,
    formatMatchDate,
    formatWeekRange,
    getRatings,
    getWeights,
    isChatOpen,
    isMatchWeek,
    isUnplayed,
    type Match,
} from '~/lib'

import { MatchActionButton, MatchStatus, MessageButton } from './match-status'
import { NoShowReport } from './no-show-report'
import { useMatchState } from './use-match-state'
import type { PlayerMatchData } from './use-player-matches'

export interface HomeMatchCardProps {
    match: Match
    playerId: number
    data: PlayerMatchData
    /** Above the opponent's name, like "This week's match" */
    label: string
    /**
     * `full` for this week's match, `small` for one left over from an earlier week, and `next` for
     * one that can't be played yet
     */
    kind: 'full' | 'small' | 'next'
    /** False for an admin viewing the page */
    isOwn: boolean
}

/** One match with where it stands and the next thing to do about it. */
export const HomeMatchCard: React.FC<HomeMatchCardProps> = ({
    match,
    playerId,
    data,
    label,
    kind,
    isOwn,
}) => {
    const opponent = data.opponentOf(match)
    const state = useMatchState(match, {
        playerId,
        opponent: opponent.first_name,
        games: data.gamesOf(match),
        myPayment: data.paymentFor(match),
        dues: data.duesFor(match),
        isOwn,
    })
    // Scores close when the week does, so all that's left is reporting a no-show
    const isTooLate = isUnplayed(match) && !isMatchWeek(match.scheduled_date)
    const { result, status, action } = isTooLate
        ? {
              result: null,
              status: { text: 'No score was sent for this match.', tone: 'warning' as const },
              action: undefined,
          }
        : state
    const isSmall = kind === 'small'
    const headingId = `match-${match.match_id}`

    return (
        <Card
            aria-labelledby={headingId}
            component="section"
            sx={{ p: isSmall ? 2 : { xs: 2.25, sm: 3 }, borderRadius: isSmall ? 5 : 6.5 }}
        >
            <Stack spacing={1.5}>
                <div>
                    <Typography color="text.secondary" fontWeight={600} variant="body2">
                        {label}
                    </Typography>
                    <Typography
                        component="h2"
                        id={headingId}
                        sx={{ mt: 0.5, overflowWrap: 'anywhere' }}
                        variant={isSmall ? 'h5' : 'h3'}
                    >
                        vs {data.nameOf(match)}
                    </Typography>
                    {!isSmall && (
                        <Typography fontWeight={700} sx={{ mt: 0.5, fontSize: '1.1rem' }}>
                            {match.is_weekly
                                ? `Week of ${formatWeekRange(match.scheduled_date)}`
                                : formatMatchDate(match)}
                        </Typography>
                    )}
                </div>
                {!isSmall && (
                    <WeightBoard
                        opponent={opponent.first_name}
                        ratings={getRatings(match, playerId)}
                        unit={result ? 'games won' : 'balls to win'}
                        values={result ?? getWeights(match, playerId)}
                    />
                )}
                {kind !== 'next' && status && <MatchStatus status={status} />}
                {kind !== 'next' && action && (
                    <MatchActionButton
                        action={action}
                        match={match}
                        size={action.main && !isSmall ? 'hero' : 'large'}
                        onPay={data.openPayment}
                    />
                )}
                {isChatOpen(match) && (
                    <MessageButton
                        name={opponent.first_name}
                        size="large"
                        unread={data.unreadOf(match)}
                        onClick={() => data.openChat(match)}
                    />
                )}
                {isOwn && canReportNoShow(match) && (
                    <NoShowReport match={match} opponent={opponent.first_name} />
                )}
            </Stack>
        </Card>
    )
}
