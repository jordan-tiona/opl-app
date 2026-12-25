import {
    Box,
    Button,
    Card,
    Chip,
    CircularProgress,
    Collapse,
    Stack,
    Typography,
} from '@mui/material'
import { memo, useState } from 'react'

import { Actions, ExpandArrow, srOnly } from '~/components/common'
import {
    BlockIcon,
    DeleteIcon,
    EditIcon,
    PrintIcon,
    TrophyIcon,
    WarningIcon,
} from '~/components/icons'
import {
    formatMatchDate,
    gameInputsToScores,
    type GameInput,
    getMatchStatus,
    isPastDue,
    isUnplayed,
    type Match,
    type Player,
} from '~/lib'
import { useGames, useRescoreMatch } from '~/lib/react-query'

import { GameRecorder } from './game-recorder'
import { GameResults } from './game-results'
import { MatchChatButton } from './match-chat-button'
import {
    MatchButton,
    MatchChips,
    MatchSummary,
    MatchText,
    OpenMatch,
    PlayerNames,
} from './match-item.styles'
import { NoShowDialog } from './no-show-dialog'
import { PaymentStatus } from './payment-status'
import { SubmittedScores } from './submitted-scores'

interface MatchItemProps {
    match: Match
    /** Every player, removed ones too */
    players: Player[]
    expanded: boolean
    /** On a player's page, whether they won */
    focusPlayerId?: number
    /** Named where the list mixes matches from different sessions */
    sessionName?: string
    onToggle: (matchId: number) => void
    onDelete?: (matchId: number) => void
    onMarkIncompleted?: (matchId: number) => void
}

const nameOf = (player: Player | undefined) =>
    player ? `${player.first_name} ${player.last_name}` : 'Unknown'

const PlayerName: React.FC<{ player: Player | undefined; won: boolean }> = ({ player, won }) => (
    <Box component="span">
        {nameOf(player)}
        {won && (
            <>
                <TrophyIcon
                    sx={{ ml: 0.5, fontSize: 17, color: 'primary.main', verticalAlign: '-2px' }}
                />
                <Box component="span" sx={srOnly}>
                    {' '}
                    (won)
                </Box>
            </>
        )}
    </Box>
)

/** What an admin can see and do with a match, once it's opened. */
const MatchDetails: React.FC<Omit<MatchItemProps, 'expanded' | 'onToggle' | 'sessionName'>> = ({
    match,
    players,
    onDelete,
    onMarkIncompleted,
}) => {
    const [isEditing, setIsEditing] = useState(false)
    const [isSettling, setIsSettling] = useState(false)
    const rescoreMatch = useRescoreMatch()
    const { data: games } = useGames({ match_id: match.match_id })
    const player1 = players.find((p) => p.player_id === match.player1_id)
    const player2 = players.find((p) => p.player_id === match.player2_id)
    const weights: [number, number] = [match.player1_weight, match.player2_weight ?? 0]
    const hasGames = match.completed && !!games?.length

    const renderScores = () => {
        if (match.completed && !games) {
            return <CircularProgress size={24} />
        }

        if (hasGames && !isEditing) {
            return <GameResults games={games} match={match} players={players} />
        }

        if (!player1 || !player2) {
            return null
        }

        if (hasGames) {
            return (
                <GameRecorder
                    initialGames={gameInputsToScores(games, player1.player_id, ...weights)}
                    matchId={match.match_id}
                    player1={player1}
                    player2={player2}
                    weights={weights}
                    onSubmit={async (inputs: GameInput[]) => {
                        await rescoreMatch.mutateAsync({ id: match.match_id, games: inputs })
                        setIsEditing(false)
                    }}
                />
            )
        }

        return (
            <>
                <SubmittedScores
                    match={match}
                    player1={player1}
                    player2={player2}
                    weights={weights}
                />
                <GameRecorder
                    matchId={match.match_id}
                    player1={player1}
                    player2={player2}
                    weights={weights}
                />
            </>
        )
    }

    const isOpen = !match.completed && !match.incompleted && !match.is_bye
    // The player who missed it could have sent a score
    const canBeNoShow = isUnplayed(match) || match.score_status === 'pending'
    // Only for a bye because of a no-show
    const missedBy = match.no_show_strike_id
        ? players.find((p) => p.player_id === match.forfeited_by_player_id)
        : undefined

    return (
        <OpenMatch spacing={2.5}>
            {match.is_bye ? (
                <Typography>
                    {missedBy
                        ? `${nameOf(player1)} has a bye, because ${nameOf(missedBy)} didn't answer or show up. Removing the strike on ${missedBy.first_name}'s page brings the match back.`
                        : `${nameOf(player1)} has a bye this week.`}
                </Typography>
            ) : (
                <>
                    {!match.completed && (
                        <Typography color="text.secondary" variant="body2">
                            Ratings: {nameOf(player1)} {player1?.rating ?? match.player1_rating},{' '}
                            {nameOf(player2)} {player2?.rating ?? match.player2_rating}
                        </Typography>
                    )}
                    <div>{renderScores()}</div>
                    <PaymentStatus match={match} players={players} />
                </>
            )}
            <Actions>
                {!match.is_bye && <MatchChatButton matchId={match.match_id} />}
                {hasGames && (
                    <Button
                        color="inherit"
                        startIcon={<EditIcon />}
                        onClick={() => setIsEditing(!isEditing)}
                    >
                        {isEditing ? 'Cancel Editing' : 'Edit Scores'}
                    </Button>
                )}
                {isOpen && !isPastDue(match) && (
                    <Button
                        color="inherit"
                        href={`/matches/print?match_id=${match.match_id}`}
                        rel="noopener"
                        startIcon={<PrintIcon />}
                        target="_blank"
                    >
                        Print Score Sheet
                    </Button>
                )}
                {onMarkIncompleted && player1 && player2 && canBeNoShow && (
                    <Button
                        color="inherit"
                        startIcon={<WarningIcon />}
                        onClick={() => setIsSettling(true)}
                    >
                        Settle a No-Show
                    </Button>
                )}
                {isSettling && player1 && player2 && (
                    <NoShowDialog
                        match={match}
                        player1={player1}
                        player2={player2}
                        onClose={() => setIsSettling(false)}
                    />
                )}
                {isOpen && !match.score_status && onMarkIncompleted && (
                    <Button
                        color="warning"
                        startIcon={<BlockIcon />}
                        onClick={() => onMarkIncompleted(match.match_id)}
                    >
                        Mark as Not Played
                    </Button>
                )}
                {!match.completed && match.score_status !== 'confirmed' && onDelete && (
                    <Button
                        color="error"
                        startIcon={<DeleteIcon />}
                        onClick={() => onDelete(match.match_id)}
                    >
                        Delete Match
                    </Button>
                )}
            </Actions>
        </OpenMatch>
    )
}

/** A match in an admin's lists. Tapping it opens its scores, dues and what can be done with it. */
export const MatchItem: React.FC<MatchItemProps> = memo(
    ({ match, players, expanded, focusPlayerId, sessionName, onToggle, ...actions }) => {
        const player1 = players.find((p) => p.player_id === match.player1_id)
        const player2 = players.find((p) => p.player_id === match.player2_id)
        const status = getMatchStatus(match)
        const detailsId = `match-${match.match_id}`
        const hasWon = (id: number | null) => match.completed && !!id && match.winner_id === id

        return (
            <Card>
                <MatchButton
                    aria-controls={expanded ? detailsId : undefined}
                    aria-expanded={expanded}
                    onClick={() => onToggle(match.match_id)}
                >
                    <MatchSummary>
                        <MatchText>
                            <PlayerNames>
                                <PlayerName player={player1} won={hasWon(match.player1_id)} />
                                {match.is_bye ? (
                                    ' has a bye'
                                ) : (
                                    <>
                                        {' vs '}
                                        <PlayerName
                                            player={player2}
                                            won={hasWon(match.player2_id)}
                                        />
                                    </>
                                )}
                            </PlayerNames>
                            <Typography color="text.secondary" component="span" variant="body2">
                                {[
                                    formatMatchDate(match),
                                    !match.is_bye &&
                                        `Weight ${match.player1_weight}:${match.player2_weight}`,
                                    sessionName,
                                ]
                                    .filter(Boolean)
                                    .join(' · ')}
                            </Typography>
                        </MatchText>
                        <MatchChips>
                            {focusPlayerId && match.completed && !match.is_bye && (
                                <Chip
                                    color={hasWon(focusPlayerId) ? 'success' : 'error'}
                                    label={hasWon(focusPlayerId) ? 'Won' : 'Lost'}
                                    size="small"
                                    sx={{ cursor: 'inherit' }}
                                    variant="outlined"
                                />
                            )}
                            <Chip
                                color={status.color}
                                label={status.label}
                                size="small"
                                sx={{ cursor: 'inherit' }}
                            />
                        </MatchChips>
                    </MatchSummary>
                    <ExpandArrow open={expanded} />
                </MatchButton>
                <Collapse unmountOnExit id={detailsId} in={expanded}>
                    <MatchDetails match={match} players={players} {...actions} />
                </Collapse>
            </Card>
        )
    },
)

/** Matches under each other, one of them open at a time. */
export const MatchList: React.FC<
    Pick<MatchItemProps, 'players' | 'focusPlayerId' | 'onDelete' | 'onMarkIncompleted'> & {
        matches: Match[]
        getSessionName?: (match: Match) => string | undefined
    }
> = ({ matches, getSessionName, ...props }) => {
    const [openId, setOpenId] = useState<number | null>(null)
    const [toggle] = useState(
        () => (id: number) => setOpenId((prev) => (prev === id ? null : id)),
    )

    return (
        <Stack spacing={1}>
            {matches.map((match) => (
                <MatchItem
                    {...props}
                    expanded={openId === match.match_id}
                    key={match.match_id}
                    match={match}
                    sessionName={getSessionName?.(match)}
                    onToggle={toggle}
                />
            ))}
        </Stack>
    )
}
