import { Box, Button, Stack, Typography } from '@mui/material'

import {
    formatMatchDate,
    formatWeekRange,
    getMatchWeek,
    getWeights,
    isChatOpen,
    isMatchWeek,
    isPastDue,
    type Match,
} from '~/lib'

import { MatchGames } from './match-games'
import { MatchRow } from './match-row'
import { MatchActionButton, MatchStatus, MessageButton } from './match-status'
import { useMatchState } from './use-match-state'
import type { PlayerMatchData } from './use-player-matches'

const srOnly = {
    position: 'absolute',
    width: '1px',
    height: '1px',
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
} as const

/** Balls to win a game, the player's first. */
const Weight: React.FC<{ weights: [number, number] }> = ({ weights: [mine, theirs] }) => (
    <Typography component="span" sx={{ flexShrink: 0, fontSize: '1.7rem', lineHeight: 1 }} variant="h4">
        <Box component="span" sx={srOnly}>
            Weight: you{' '}
        </Box>
        <Box component="span" sx={{ color: 'primary.main' }}>
            {mine}
        </Box>
        <Box component="span" sx={{ px: 0.4, color: 'text.secondary', fontWeight: 500 }}>
            :
        </Box>
        <Box component="span" sx={srOnly}>
            them{' '}
        </Box>
        <Box component="span" sx={{ color: 'info.main' }}>
            {theirs}
        </Box>
    </Typography>
)

/** The score, and whether that was a win. */
const Outcome: React.FC<{ score?: string; text: string; won?: boolean }> = ({
    score,
    text,
    won = false,
}) => (
    <Box component="span" sx={{ flexShrink: 0, textAlign: 'right' }}>
        {score && (
            <Typography
                component="span"
                sx={{ display: 'block', fontSize: '1.7rem', lineHeight: 1 }}
                variant="h4"
            >
                {score}
            </Typography>
        )}
        <Typography
            color={won ? 'success.main' : 'text.secondary'}
            component="span"
            fontWeight={600}
            variant="body2"
        >
            {text}
        </Typography>
    </Box>
)

/** One of a player's matches, with its score, and what's left to do for it. */
export const PlayerMatchRow: React.FC<{
    match: Match
    playerId: number
    data: PlayerMatchData
    /** False for an admin viewing the page */
    isOwn: boolean
}> = ({ match, playerId, data, isOwn }) => {
    const opponent = data.opponentOf(match).first_name
    const games = data.gamesOf(match)
    const { result, status, action } = useMatchState(match, {
        playerId,
        opponent,
        games,
        myPayment: data.paymentFor(match),
        dues: data.duesFor(match),
        isOwn,
    })
    const isNow = isMatchWeek(match.scheduled_date)
    const when = match.is_weekly ? formatWeekRange(match.scheduled_date) : formatMatchDate(match)
    const shared = {
        week: data.weekOf(match),
        detail: isNow ? `This week, ${when}` : when,
        current: isNow && !match.completed && !match.incompleted,
    }

    if (match.is_bye) {
        return <MatchRow {...shared} title="Bye week" />
    }

    const title = data.nameOf(match)

    if (match.completed) {
        const won = match.winner_id === playerId
        const receipt = action && (
            <Button
                sx={{ minHeight: 44, mt: games.length > 0 ? 1.5 : 0 }}
                variant="outlined"
                onClick={() => data.openPayment(match)}
            >
                {action.label}
            </Button>
        )

        return (
            <MatchRow
                {...shared}
                end={<Outcome score={result?.join('–')} text={won ? 'Won' : 'Lost'} won={won} />}
                more={
                    games.length > 0 && (
                        <>
                            <MatchGames games={games} match={match} playerId={playerId} />
                            {receipt}
                        </>
                    )
                }
                title={title}
            >
                {games.length === 0 && receipt}
            </MatchRow>
        )
    }

    if (isPastDue(match)) {
        return <MatchRow {...shared} end={<Outcome text="Not played" />} title={title} />
    }

    const hasStarted = new Date() >= getMatchWeek(match.scheduled_date)[0]
    const showsState = hasStarted || match.incompleted
    const shownAction = showsState ? action : undefined
    const canChat = isChatOpen(match)
    const hasButtons = canChat || !!shownAction

    return (
        <MatchRow
            {...shared}
            end={
                result ? (
                    <Outcome
                        score={result.join('–')}
                        text={result[0] > result[1] ? 'Won' : 'Lost'}
                        won={result[0] > result[1]}
                    />
                ) : (
                    !match.incompleted && <Weight weights={getWeights(match, playerId)} />
                )
            }
            title={title}
        >
            {(showsState || canChat) && (
                <Stack spacing={1.5}>
                    {showsState && status && <MatchStatus status={status} />}
                    {hasButtons && (
                        <Stack direction="row" flexWrap="wrap" gap={1} sx={{ '& > *': { minHeight: 44 } }}>
                            {shownAction && (
                                <MatchActionButton
                                    action={shownAction}
                                    match={match}
                                    size="medium"
                                    onPay={data.openPayment}
                                />
                            )}
                            {canChat && (
                                <MessageButton
                                    name={opponent}
                                    unread={data.unreadOf(match)}
                                    onClick={() => data.openChat(match)}
                                />
                            )}
                        </Stack>
                    )}
                </Stack>
            )}
        </MatchRow>
    )
}
