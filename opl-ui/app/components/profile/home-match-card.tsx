import { Box, Button, Card, Chip, Stack, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router'

import {
    ChatIcon,
    CheckCircleIcon,
    ChevronRightIcon,
    ClockIcon,
    type IconComponent,
    WarningIcon,
} from '~/components/icons'
import {
    countWins,
    formatMatchDate,
    formatWeekRange,
    type Game,
    getMatchState,
    getWeights,
    isChatOpen,
    type Match,
    type MatchState,
    type Payment,
    submittedResult,
} from '~/lib'
import { useMatchScoreSubmission } from '~/lib/react-query'

import { WeightBoard } from './weight-board'

const STATUS_ICONS: Record<NonNullable<MatchState['status']>['tone'], IconComponent> = {
    info: ClockIcon,
    success: CheckCircleIcon,
    warning: WarningIcon,
    error: WarningIcon,
}

export interface HomeMatchCardProps {
    match: Match
    playerId: number
    opponent: { first_name: string; last_name: string }
    /** Above the opponent's name, like "This week's match" */
    label: string
    /**
     * `full` for this week's match, `small` for one left over from an earlier week, and `next` for
     * one that can't be played yet
     */
    kind: 'full' | 'small' | 'next'
    games?: Game[]
    myPayment?: Payment
    /** The session's dues, in dollars */
    dues: number
    unread: number
    /** False for an admin viewing the page, who can't load the player's submitted scores */
    isOwn: boolean
    onPay: (match: Match) => void
    onChat: (match: Match) => void
}

/** One match with where it stands and the next thing to do about it. */
export const HomeMatchCard: React.FC<HomeMatchCardProps> = ({
    match,
    playerId,
    opponent,
    label,
    kind,
    games,
    myPayment,
    dues,
    unread,
    isOwn,
    onPay,
    onChat,
}) => {
    const { data: submission } = useMatchScoreSubmission(
        isOwn && match.score_status && !match.completed ? match.match_id : 0,
    )
    const matchGames = games?.filter((g) => g.match_id === match.match_id) ?? []
    const result =
        match.completed && matchGames.length > 0
            ? countWins(matchGames, playerId)
            : submittedResult(match, submission, playerId)
    const { status, action } =
        kind === 'next'
            ? {}
            : getMatchState(match, {
                  opponent: opponent.first_name,
                  myPayment,
                  dues,
                  result,
                  won: match.completed ? match.winner_id === playerId : undefined,
                  sentScore: submission && !!submission.my_submission,
              })
    const isSmall = kind === 'small'
    const headingId = `match-${match.match_id}`
    const StatusIcon = status && STATUS_ICONS[status.tone]

    const actionProps = action && {
        ...(action.opens === 'score'
            ? { component: RouterLink, to: `/score/${match.match_id}` }
            : { onClick: () => onPay(match) }),
        ...(action.main
            ? ({ size: isSmall ? 'large' : 'hero', variant: 'contained' } as const)
            : ({ size: 'large', variant: 'outlined' } as const)),
    }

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
                        vs {opponent.first_name} {opponent.last_name}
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
                        unit={result ? 'games won' : 'balls to win'}
                        values={result ?? getWeights(match, playerId)}
                    />
                )}

                {status && StatusIcon && (
                    <Box sx={{ display: 'flex', gap: 1.25, alignItems: 'flex-start' }}>
                        <StatusIcon color={status.tone} sx={{ fontSize: 22, mt: '1px' }} />
                        <Typography fontWeight={600}>{status.text}</Typography>
                    </Box>
                )}

                {action && (
                    <Button
                        {...actionProps}
                        endIcon={action.main && action.opens === 'score' ? <ChevronRightIcon /> : undefined}
                    >
                        {action.label}
                    </Button>
                )}

                {isChatOpen(match) && (
                    <Button
                        size="large"
                        startIcon={<ChatIcon />}
                        variant="outlined"
                        onClick={() => onChat(match)}
                    >
                        Message {opponent.first_name}
                        {unread > 0 && (
                            <Chip
                                color="error"
                                label={`${unread} new`}
                                size="small"
                                sx={{ ml: 1.25, cursor: 'inherit' }}
                            />
                        )}
                    </Button>
                )}
            </Stack>
        </Card>
    )
}
