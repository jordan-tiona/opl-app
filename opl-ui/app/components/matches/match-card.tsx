import { Block as BlockIcon, Delete as DeleteIcon, ExpandMore as ExpandMoreIcon, Print as PrintIcon } from '@mui/icons-material'
import {
    Box,
    Card,
    CardContent,
    Chip,
    Collapse,
    Divider,
    IconButton,
    Tooltip,
    Typography,
} from '@mui/material'
import { memo, useCallback } from 'react'

import { SessionChip } from '~/components/common'
import { getMatchStatus, isPastDue, type Match, type Player } from '~/lib'
import { useGames } from '~/lib/react-query'

import { GameRecorder } from './game-recorder'
import { GameResults } from './game-results'
import { MatchChatButton } from './match-chat-button'
import { PaymentStatus } from './payment-status'
import { SubmittedScores } from './submitted-scores'

function formatDate(dateString: string, isWeekly: boolean): string {
    const date = new Date(dateString)

    if (isWeekly) {
        // Show the Monday of the week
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

interface MatchCardProps {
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

export const MatchCard: React.FC<MatchCardProps> = memo(
    ({
        match,
        players,
        expanded,
        focusPlayerId,
        sessionName,
        onToggle,
        onDelete,
        onMarkIncompleted,
    }: MatchCardProps) => {
        const player1 = players.find((p) => p.player_id === match.player1_id)
        const player2 = players.find((p) => p.player_id === match.player2_id)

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

        const handleToggle = useCallback(() => onToggle(match.match_id), [onToggle, match.match_id])

        return (
            <Card sx={{ mb: 2 }}>
                <CardContent
                    sx={{ cursor: 'pointer', pb: expanded ? 2 : undefined }}
                    onClick={handleToggle}
                >
                    <Box
                        sx={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 1,
                            mb: 1,
                        }}
                    >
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
                        <Box sx={{ flex: 1 }} />
                        {!match.completed && !match.incompleted && !match.is_bye && !pastDue && (
                            <Tooltip title="Print score sheet">
                                <IconButton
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
                        {onMarkIncompleted && !match.completed && !match.incompleted && !match.is_bye && !pastDue && !match.score_status && (
                            <Tooltip title="Mark as not played">
                                <IconButton
                                    color="warning"
                                    size="small"
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        onMarkIncompleted(match.match_id)
                                    }}
                                >
                                    <BlockIcon fontSize="small" />
                                </IconButton>
                            </Tooltip>
                        )}
                        {onDelete && !match.completed && match.score_status !== 'confirmed' && (
                            <Tooltip title="Delete match">
                                <IconButton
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
                        <IconButton
                            size="small"
                            sx={{
                                transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
                                transition: 'transform 0.2s',
                            }}
                        >
                            <ExpandMoreIcon />
                        </IconButton>
                    </Box>
                    <Box
                        sx={{
                            display: 'flex',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            columnGap: 1,
                            rowGap: 0.5,
                            mb: 1,
                        }}
                    >
                        <Typography color="text.secondary" variant="body2">
                            {formatDate(match.scheduled_date, match.is_weekly)}
                        </Typography>
                        <SessionChip name={sessionName} />
                    </Box>
                    <Typography sx={{ mb: 0.5 }} variant="h6">
                        {player1 ? `${player1.first_name} ${player1.last_name}` : 'Unknown'} (
                        {p1Rating})
                    </Typography>
                    {match.is_bye ? (
                        <Typography color="text.secondary" sx={{ mb: 1 }} variant="body1">
                            Bye week
                        </Typography>
                    ) : (
                        <>
                            <Typography color="text.secondary" sx={{ mb: 0.5 }} variant="body2">
                                vs.
                            </Typography>
                            <Typography sx={{ mb: 1 }} variant="h6">
                                {player2 ? `${player2.first_name} ${player2.last_name}` : 'Unknown'} (
                                {p2Rating})
                            </Typography>
                            <Typography color="secondary" variant="body1">
                                Weight: {p1Weight}-{p2Weight}
                            </Typography>
                        </>
                    )}
                </CardContent>
                <Collapse unmountOnExit in={expanded} timeout="auto">
                    <CardContent sx={{ pt: 0 }}>
                        <Divider sx={{ mb: 2 }} />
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
                                        gap: 3,
                                        mb: 2,
                                        justifyContent: 'center',
                                    }}
                                >
                                    <Box sx={{ textAlign: 'center' }}>
                                        <Typography fontWeight={600} variant="subtitle1">
                                            {player1
                                                ? `${player1.first_name} ${player1.last_name}`
                                                : 'Unknown'}
                                        </Typography>
                                        <Typography color="text.secondary" variant="body2">
                                            Rating: {p1Rating}
                                        </Typography>
                                    </Box>
                                    <Box sx={{ textAlign: 'center' }}>
                                        <Typography color="text.secondary" variant="subtitle1">
                                            VS
                                        </Typography>
                                        <Typography color="text.secondary" variant="body2">
                                            {p1Weight}-{p2Weight}
                                        </Typography>
                                    </Box>
                                    <Box sx={{ textAlign: 'center' }}>
                                        <Typography fontWeight={600} variant="subtitle1">
                                            {player2
                                                ? `${player2.first_name} ${player2.last_name}`
                                                : 'Unknown'}
                                        </Typography>
                                        <Typography color="text.secondary" variant="body2">
                                            Rating: {p2Rating}
                                        </Typography>
                                    </Box>
                                </Box>

                                <Divider sx={{ my: 2 }} />

                                {match.completed && existingGames && existingGames.length > 0 ? (
                                    <GameResults games={existingGames} match={match} players={players} />
                                ) : player1 && player2 ? (
                                    <>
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
                                    </>
                                ) : null}

                                {expanded && <PaymentStatus match={match} players={players} />}
                                <MatchChatButton matchId={match.match_id} />
                            </>
                        )}
                    </CardContent>
                </Collapse>
            </Card>
        )
    },
)
