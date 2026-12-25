import { Box, Button, Chip, Collapse, Typography } from '@mui/material'
import { useState } from 'react'

import {
    DisputeDialog,
    EnteredGame,
    GameRecorder,
    getEntries,
    MatchChatButton,
    PaymentStatus,
    ScoreComparison,
} from '~/components/matches'
import {
    describeDifference,
    formatWeekRange,
    type GameInput,
    isVoidedByRule,
    type Match,
    type Player,
} from '~/lib'
import { useMatchSubmissions } from '~/lib/react-query'

interface SettleCaseProps {
    match: Match
    player1: Player
    player2: Player
    divisionName?: string
}

/** A match waiting on the admin: why, and the button that finishes it. */
export const SettleCase: React.FC<SettleCaseProps> = ({
    match,
    player1,
    player2,
    divisionName,
}) => {
    const [settling, setSettling] = useState(false)
    const [finishing, setFinishing] = useState(false)
    const { data: submissions } = useMatchSubmissions(match.match_id)
    const players: [Player, Player] = [player1, player2]
    const weights: [number, number] = [match.player1_weight, match.player2_weight!]
    const names = players.map((p) => `${p.first_name} ${p.last_name}`).join(' vs ')
    const removed = players.filter((p) => p.deleted).map((p) => p.first_name)
    const isVoided = isVoidedByRule(match)
    const isDisputed = match.score_status === 'disputed'
    const entries = getEntries(submissions ?? [], [player1.player_id, player2.player_id])
    const entered = players.filter((_, i) => entries[i])
    // What's left is the dues, or entering it as played
    const isAgreed = match.score_status === 'confirmed'
    // The other one, if it was different, doesn't count anymore
    const confirmed = submissions?.find((s) => s.status === 'confirmed')
    const confirmedGames: GameInput[] =
        isAgreed && confirmed ? JSON.parse(confirmed.games_json) : []
    const difference = entries[0] && entries[1] && describeDifference(entries[0], entries[1])

    const describe = () => {
        if (isVoided) {
            return `They disagreed on ${difference ?? 'the score'}, so each got a strike. You can still use one player's score.`
        }

        if (isAgreed) {
            return `The score is confirmed, but ${removed.join(' and ')} left before the dues were.`
        }

        if (difference) {
            return `They disagree on ${difference}.`
        }

        return `Only ${entered[0]?.first_name ?? 'one player'} entered a score, and ${removed.join(' and ')} left the league.`
    }

    return (
        <Box
            aria-label={names}
            component="article"
            sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: 1.25,
                mt: 2,
                pt: 2,
                borderTop: 1,
                borderColor: 'divider',
            }}
        >
            <Chip
                color={isDisputed ? 'error' : 'default'}
                label={
                    isVoided
                        ? 'Voided by the rules'
                        : isDisputed
                          ? 'Players disagree'
                          : 'Player removed'
                }
                size="small"
                sx={{ alignSelf: 'flex-start', fontWeight: 700 }}
            />
            <div>
                <Typography component="h3" variant="h6">
                    {names}
                </Typography>
                <Typography color="text.secondary" variant="body2">
                    {divisionName && `${divisionName} · `}
                    <Box component="span" sx={{ whiteSpace: 'nowrap' }}>
                        Week of {formatWeekRange(match.scheduled_date)}
                    </Box>{' '}
                    ·{' '}
                    <Box component="span" sx={{ whiteSpace: 'nowrap' }}>
                        Weight {weights.join(':')}
                    </Box>
                </Typography>
            </div>
            {submissions && <Typography>{describe()}</Typography>}
            {difference && !isAgreed && (
                <ScoreComparison onlyDifferent entries={entries} players={players} weights={weights} />
            )}
            {confirmedGames.length > 0 && (
                <Box aria-label="Confirmed score" component="ol" sx={{ m: 0, pl: 3, fontWeight: 700 }}>
                    {confirmedGames.map((game, i) => (
                        <Box component="li" key={i} sx={{ py: 0.25 }}>
                            <EnteredGame game={game} players={players} weights={weights} />
                        </Box>
                    ))}
                </Box>
            )}
            {isAgreed ? (
                <>
                    <Button
                        aria-expanded={finishing}
                        aria-label={`${finishing ? 'Hide Match' : 'Finish Match'}: ${names}`}
                        size="large"
                        variant="outlined"
                        onClick={() => setFinishing(!finishing)}
                    >
                        {finishing ? 'Hide Match' : 'Finish Match'}
                    </Button>
                    <Collapse unmountOnExit in={finishing}>
                        <GameRecorder
                            matchId={match.match_id}
                            player1={player1}
                            player2={player2}
                            weights={weights}
                        />
                        <PaymentStatus match={match} players={players} />
                    </Collapse>
                </>
            ) : (
                <Button
                    aria-label={`${isVoided ? 'Review' : 'Settle Score'}: ${names}`}
                    disabled={!submissions?.length}
                    size="large"
                    variant={isVoided ? 'outlined' : 'contained'}
                    onClick={() => setSettling(true)}
                >
                    {isVoided ? 'Review' : 'Settle Score'}
                </Button>
            )}
            <MatchChatButton matchId={match.match_id} />
            {settling && submissions && (
                <DisputeDialog
                    match={match}
                    player1={player1}
                    player2={player2}
                    submissions={submissions}
                    weights={weights}
                    onClose={() => setSettling(false)}
                />
            )}
        </Box>
    )
}
