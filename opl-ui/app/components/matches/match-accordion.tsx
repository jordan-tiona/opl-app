import { Block as BlockIcon, Delete as DeleteIcon, Edit as EditIcon, ExpandMore as ExpandMoreIcon, Print as PrintIcon } from '@mui/icons-material'
import {
    Accordion,
    AccordionDetails,
    AccordionSummary,
    Box,
    Chip,
    Divider,
    IconButton,
    Tooltip,
    Typography,
} from '@mui/material'
import { memo, useCallback, useState } from 'react'

import { SessionChip } from '~/components/common'
import {
    type Game,
    type GameInput,
    getMatchStatus,
    isPastDue,
    type Match,
    type Player,
} from '~/lib'
import { useGames, useRescoreMatch } from '~/lib/react-query'

import { GameRecorder } from './game-recorder'
import { GameResults } from './game-results'
import { MatchChatButton } from './match-chat-button'
import { PaymentStatus } from './payment-status'
import { SubmittedScores } from './submitted-scores'

function formatDate(dateString: string, isWeekly: boolean): string {
    const date = new Date(dateString)

    if (isWeekly) {
        const monday = new Date(date)

        monday.setDate(date.getDate() - date.getDay() + (date.getDay() === 0 ? -6 : 1))

        return 'Week of ' + monday.toLocaleDateString('en-US', {
            weekday: 'short',
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        })
    }

    return date.toLocaleDateString('en-US', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    })
}

interface MatchAccordionProps {
    match: Match
    players: Player[]
    expanded: boolean
    focusPlayerId?: number
    /** Shown on a chip, where the list mixes matches from different sessions */
    sessionName?: string
    onToggle: (matchId: number) => void
    onDelete?: (matchId: number) => void
    onMarkIncompleted?: (matchId: number) => void
}

export const MatchAccordion: React.FC<MatchAccordionProps> = memo(
    ({
        match,
        players,
        expanded,
        focusPlayerId,
        sessionName,
        onToggle,
        onDelete,
        onMarkIncompleted,
    }: MatchAccordionProps) => {
        const player1 = players.find((p) => p.player_id === match.player1_id)
        const player2 = players.find((p) => p.player_id === match.player2_id)
        const [isEditing, setIsEditing] = useState(false)
        const rescoreMatch = useRescoreMatch()

        const { data: existingGames } = useGames({
            match_id: expanded ? match.match_id : undefined,
        })
        const pastDue = isPastDue(match)
        const status = getMatchStatus(match)

        const p1Rating = match.completed ? (match.player1_rating ?? 0) : (player1?.rating ?? match.player1_rating ?? 0)
        const p2Rating = match.completed ? (match.player2_rating ?? 0) : (player2?.rating ?? match.player2_rating ?? 0)
        const [p1Weight, p2Weight] = match.is_bye
            ? [null, null]
            : [match.player1_weight, match.player2_weight]

        const handleToggle = useCallback(() => {
            onToggle(match.match_id)
            setIsEditing(false)
        }, [onToggle, match.match_id])

        const buildInitialScores = (games: Game[], p1Weight: number, p2Weight: number) =>
            games.map((g) => {
                if (g.winner_id === match.player1_id) {
                    return { player1Score: p1Weight, player2Score: p2Weight - g.balls_remaining }
                } else {
                    return { player1Score: p1Weight - g.balls_remaining, player2Score: p2Weight }
                }
            })

        const handleRescore = useCallback(
            async (gameInputs: GameInput[]) => {
                await rescoreMatch.mutateAsync({ id: match.match_id, games: gameInputs })
                setIsEditing(false)
            },
            [rescoreMatch, match.match_id],
        )

        return (
            <Accordion
                expanded={expanded}
                slotProps={{ transition: { unmountOnExit: true } }}
                onChange={handleToggle}
            >
                <AccordionSummary expandIcon={<ExpandMoreIcon />} slotProps={{ root: { component: 'div' } }}>
                    <Box
                        sx={{ display: 'flex', alignItems: 'center', gap: 2, width: '100%', pr: 2 }}
                    >
                        <Typography color="text.secondary" sx={{ minWidth: 140 }}>
                            {formatDate(match.scheduled_date, match.is_weekly)}
                        </Typography>
                        <Typography sx={{ flex: 1 }}>
                            {match.is_bye ? (
                                <>
                                    {player1
                                        ? `${player1.first_name} ${player1.last_name}`
                                        : 'Unknown'}
                                    {' — Bye'}
                                </>
                            ) : (
                                <>
                                    {player1
                                        ? `${player1.first_name} ${player1.last_name} (${p1Rating})`
                                        : 'Unknown'}
                                    {' vs '}
                                    {player2
                                        ? `${player2.first_name} ${player2.last_name} (${p2Rating})`
                                        : 'Unknown'}
                                </>
                            )}
                        </Typography>
                        <SessionChip name={sessionName} />
                        {!match.is_bye && (
                            <Typography
                                color="text.secondary"
                                sx={{ minWidth: 50, textAlign: 'center' }}
                            >
                                {p1Weight}-{p2Weight}
                            </Typography>
                        )}
                        <Chip
                            color={status.color}
                            label={status.label}
                            size="small"
                        />
                        {focusPlayerId && match.completed && !match.is_bye && (
                            <Chip
                                color={match.winner_id === focusPlayerId ? 'success' : 'error'}
                                label={match.winner_id === focusPlayerId ? 'Won' : 'Lost'}
                                size="small"
                                variant="outlined"
                            />
                        )}
                        {!match.completed && !match.incompleted && !match.is_bye && !pastDue && (
                            <Tooltip title="Print score sheet">
                                <IconButton
                                    aria-label="Print score sheet"
                                    size="small"
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        window.open(`/matches/print?match_id=${match.match_id}`, '_blank')
                                    }}
                                >
                                    <PrintIcon fontSize="small" />
                                </IconButton>
                            </Tooltip>
                        )}
                        {onDelete && !match.completed && match.score_status !== 'confirmed' && (
                            <Tooltip title="Delete match">
                                <IconButton
                                    aria-label="Delete match"
                                    color="error"
                                    size="small"
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        onDelete(match.match_id)
                                    }}
                                >
                                    <DeleteIcon fontSize="small" />
                                </IconButton>
                            </Tooltip>
                        )}
                    </Box>
                </AccordionSummary>
                <AccordionDetails>
                    {match.is_bye ? (
                        <Typography color="text.secondary" sx={{ textAlign: 'center', py: 1 }}>
                            {player1 ? `${player1.first_name} ${player1.last_name}` : 'Unknown'} has a bye this week.
                        </Typography>
                    ) : (
                        <>
                            <Box
                                sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 4,
                                    mb: 3,
                                    justifyContent: 'center',
                                }}
                            >
                                <Box sx={{ textAlign: 'center' }}>
                                    <Typography variant="h6">
                                        {player1 ? `${player1.first_name} ${player1.last_name}` : 'Unknown'}
                                    </Typography>
                                    <Typography color="text.secondary" variant="body2">
                                        Rating: {p1Rating}
                                    </Typography>
                                </Box>
                                <Box sx={{ textAlign: 'center' }}>
                                    <Typography color="text.secondary" variant="h6">
                                        VS
                                    </Typography>
                                    <Typography color="text.secondary" variant="body2">
                                        {p1Weight}-{p2Weight}
                                    </Typography>
                                </Box>
                                <Box sx={{ textAlign: 'center' }}>
                                    <Typography variant="h6">
                                        {player2 ? `${player2.first_name} ${player2.last_name}` : 'Unknown'}
                                    </Typography>
                                    <Typography color="text.secondary" variant="body2">
                                        Rating: {p2Rating}
                                    </Typography>
                                </Box>
                            </Box>

                            <Divider sx={{ my: 2 }} />

                            {match.completed && existingGames && existingGames.length > 0 ? (
                                isEditing && player1 && player2 ? (
                                    <GameRecorder
                                        initialGames={buildInitialScores(existingGames, p1Weight!, p2Weight!)}
                                        matchId={match.match_id}
                                        player1={player1}
                                        player2={player2}
                                        weights={[p1Weight!, p2Weight!]}
                                        onSubmit={handleRescore}
                                    />
                                ) : (
                                    <Box>
                                        <GameResults games={existingGames} match={match} players={players} />
                                        <Box sx={{ mt: 2, display: 'flex', justifyContent: 'flex-end' }}>
                                            <Tooltip title="Edit match scores">
                                                <IconButton size="small" onClick={() => setIsEditing(true)}>
                                                    <EditIcon fontSize="small" />
                                                </IconButton>
                                            </Tooltip>
                                        </Box>
                                    </Box>
                                )
                            ) : player1 && player2 ? (
                                <Box>
                                    <SubmittedScores
                                        match={match}
                                        player1={player1}
                                        player2={player2}
                                        weights={[p1Weight!, p2Weight!]}
                                    />
                                    <GameRecorder
                                        matchId={match.match_id}
                                        player1={player1}
                                        player2={player2}
                                        weights={[p1Weight!, p2Weight!]}
                                    />
                                    {onMarkIncompleted && !match.incompleted && !match.score_status && (
                                        <Box sx={{ mt: 2, display: 'flex', justifyContent: 'flex-end' }}>
                                            <Tooltip title="Mark as not played">
                                                <IconButton
                                                    color="warning"
                                                    size="small"
                                                    onClick={() => onMarkIncompleted(match.match_id)}
                                                >
                                                    <BlockIcon fontSize="small" />
                                                </IconButton>
                                            </Tooltip>
                                        </Box>
                                    )}
                                </Box>
                            ) : null}

                            <PaymentStatus match={match} players={players} />
                            <MatchChatButton matchId={match.match_id} />
                        </>
                    )}
                </AccordionDetails>
            </Accordion>
        )
    },
)
