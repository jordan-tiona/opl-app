import { Box, Button, Typography } from '@mui/material'
import { useEffect, useState } from 'react'

import { srOnly } from '~/components/common'
import {
    CheckIcon,
    DeleteIcon,
    FlipIcon,
    MatchesIcon,
    SendIcon,
    UndoIcon,
} from '~/components/icons'
import {
    gameBreaker,
    type GameScore,
    gameWinner,
    joinDraft,
    loadFirstBreak,
    loadScoreDraft,
    LOWEST_SENT,
    saveFirstBreak,
    saveScoreDraft,
    splitDraft,
    tallyGames,
} from '~/lib'

import { FinalScore, GameList } from './game-list'
import { LagDialog } from './lag-dialog'
import { ScoreDialog } from './score-dialog'
import { BarButton, BarIconButton, CheckGames, FixHint } from './score-entry.styles'
import { Scoreboard, ScoreFrame, ScoreHeader } from './scoreboard'

const NEW_GAME: GameScore = { player1Score: 0, player2Score: 0 }

interface ScoreEntryProps {
    matchId: number
    /** Balls to win a game, the player's own first */
    weights: [number, number]
    race: number
    /** Their first name */
    opponent: string
    /** They've already sent their score */
    opponentSent: boolean
    /** The score sent before, when it's being changed */
    sent?: GameScore[]
    isSending: boolean
    onSend: (games: GameScore[]) => void
    /** Goes back without sending */
    onLeave: () => void
    /** Shows the score the opponent sent, to accept it. What's entered here is kept. */
    onSeeTheirs?: () => void
}

/**
 * Keeps score at the table, a ball at a time, then sends it. What's entered is kept on the phone.
 * In the games, player 1 is always the player holding it.
 */
export const ScoreEntry: React.FC<ScoreEntryProps> = ({
    matchId,
    weights,
    race,
    opponent,
    opponentSent,
    sent,
    isSending,
    onSend,
    onLeave,
    onSeeTheirs,
}) => {
    const [initial] = useState(() => splitDraft(sent ?? loadScoreDraft(matchId), ...weights))
    const [games, setGames] = useState(initial.games)
    const [current, setCurrent] = useState(initial.current)
    /** The current game before each ball, to undo them */
    const [history, setHistory] = useState<GameScore[]>([])
    const [fixing, setFixing] = useState<{ index: number; game: GameScore } | null>(null)
    const [removing, setRemoving] = useState(false)
    const [listOpen, setListOpen] = useState(false)
    const [flipped, setFlipped] = useState(false)
    const [announcement, setAnnouncement] = useState('')
    const [firstBreak, setFirstBreak] = useState(() => loadFirstBreak(matchId))
    /**
     * Asking who won the lag. Before the match, or to change it later. Once the opponent has sent a
     * score, it's been played.
     */
    const [lag, setLag] = useState<'asking' | 'changing' | null>(() =>
        !firstBreak && !sent && !opponentSent && joinDraft(initial.games, initial.current).length === 0
            ? 'asking'
            : null,
    )

    useEffect(() => {
        saveScoreDraft(matchId, joinDraft(games, current))
    }, [matchId, games, current])

    const tally = tallyGames(games, ...weights, race)
    const wins: [number, number] = [tally.p1Wins, tally.p2Wins]
    const isOver = wins.some((n) => n >= race)
    const winner = gameWinner(current, ...weights)

    /** e.g. "You break", or undefined if nobody said who won the lag */
    const describeBreak = (gameIndex: number, first = firstBreak) => {
        const breaker = gameBreaker(first, gameIndex)

        return breaker === null ? undefined : breaker === 1 ? 'You break' : `${opponent} breaks`
    }

    const pickFirstBreak = (player: 1 | 2) => {
        saveFirstBreak(matchId, player)
        setFirstBreak(player)
        setLag(null)
        setAnnouncement(describeBreak(games.length, player) ?? '')
    }

    const describe = (score: [number, number]) => `You ${score[0]} – ${score[1]} ${opponent}`

    const changeBall = (game: GameScore, who: 'you' | 'them') => {
        if (fixing) {
            setFixing({ ...fixing, game })
        } else {
            setHistory([...history, current])
            setCurrent(game)
        }

        const balls = who === 'you' ? game.player1Score : game.player2Score

        setAnnouncement(`${who === 'you' ? 'You' : opponent}: ${balls}`)
        // Not on iPhones
        navigator.vibrate?.(12)
    }

    const undo = () => {
        setCurrent(history.at(-1) ?? NEW_GAME)
        setHistory(history.slice(0, -1))
    }

    const finishGame = () => {
        setGames([...games, current])
        setCurrent(NEW_GAME)
        setHistory([])
        setAnnouncement(describeBreak(games.length + 1) ?? '')
    }

    const fix = (index: number) => {
        setListOpen(false)
        setFixing({ index, game: games[index] })
    }

    const stopFixing = () => {
        setFixing(null)
        setRemoving(false)
        // Back to the list it was opened from
        setListOpen(!isOver)
    }

    const live = (
        <Box aria-live="polite" sx={srOnly}>
            {announcement}
        </Box>
    )

    if (fixing) {
        const isFinished = gameWinner(fixing.game, ...weights) !== null
        const number = fixing.index + 1

        return (
            <ScoreFrame>
                <ScoreHeader
                    left={
                        <BarButton variant="outlined" onClick={stopFixing}>
                            Cancel
                        </BarButton>
                    }
                    right={
                        <>
                            <BarIconButton
                                aria-label={`Remove game ${number}`}
                                variant="outlined"
                                onClick={() => setRemoving(true)}
                            >
                                <DeleteIcon />
                            </BarIconButton>
                            <BarButton
                                disabled={!isFinished}
                                startIcon={<CheckIcon />}
                                variant="contained"
                                onClick={() => {
                                    setGames(
                                        games.map((g, i) => (i === fixing.index ? fixing.game : g)),
                                    )
                                    stopFixing()
                                }}
                            >
                                Save
                            </BarButton>
                        </>
                    }
                    subtitle={
                        <FixHint>
                            {isFinished ? "Save it when it's right" : 'Someone has to win it'}
                        </FixHint>
                    }
                    title={`Fix game ${number}`}
                />
                <Scoreboard
                    flipped={false}
                    game={fixing.game}
                    opponent={opponent}
                    race={race}
                    weights={weights}
                    wins={wins}
                    onChange={changeBall}
                />
                {removing && (
                    <ScoreDialog
                        title={`Remove game ${number}?`}
                        onClose={() => setRemoving(false)}
                    >
                        <Button
                            color="error"
                            size="large"
                            variant="contained"
                            onClick={() => {
                                setGames(games.filter((_, i) => i !== fixing.index))
                                stopFixing()
                            }}
                        >
                            Remove Game
                        </Button>
                        <Button size="large" variant="outlined" onClick={() => setRemoving(false)}>
                            Keep It
                        </Button>
                    </ScoreDialog>
                )}
                {live}
            </ScoreFrame>
        )
    }

    const leave = (
        <Button size="large" variant="outlined" onClick={onLeave}>
            {sent ? 'Keep What I Sent' : 'Leave for Now'}
        </Button>
    )

    const seeTheirs = onSeeTheirs && (
        <Button size="large" variant="outlined" onClick={onSeeTheirs}>
            See {opponent}'s Score
        </Button>
    )

    if (isOver) {
        const isRaised = games.some((g) => Math.min(g.player1Score, g.player2Score) < LOWEST_SENT)

        return (
            <ScoreFrame>
                <CheckGames spacing={2}>
                    <Typography component="h1" variant="h3">
                        Check the games
                    </Typography>
                    <FinalScore opponent={opponent} score={wins} />
                    <GameList games={games} opponent={opponent} weights={weights} onFix={fix} />
                    {isRaised && (
                        <Typography>
                            The lowest score you can send is −{-LOWEST_SENT}, so anything below that
                            is sent as −{-LOWEST_SENT}.
                        </Typography>
                    )}
                    <Typography color={tally.complete ? 'text.secondary' : 'warning.main'}>
                        {tally.complete
                            ? opponentSent
                                ? `${opponent} has sent a score too. If they match, it's confirmed.`
                                : `${opponent} can accept your score, or send their own.`
                            : `There's a game too many, or one that isn't finished. The match ends when someone wins ${race}.`}
                    </Typography>
                    <Button
                        disabled={!tally.complete || isSending}
                        size="hero"
                        startIcon={<SendIcon />}
                        variant="contained"
                        onClick={() => onSend(games)}
                    >
                        {isSending ? 'Sending...' : 'Send Score'}
                    </Button>
                    {seeTheirs}
                    {leave}
                </CheckGames>
            </ScoreFrame>
        )
    }

    const after: [number, number] = [
        wins[0] + (winner === 1 ? 1 : 0),
        wins[1] + (winner === 2 ? 1 : 0),
    ]
    const winsMatch = after.some((n) => n >= race)
    const isFresh = games.length === 0 && history.length === 0 && joinDraft([], current).length === 0
    const nextBreak = describeBreak(games.length + 1)

    return (
        <ScoreFrame>
            <ScoreHeader
                left={
                    <BarButton
                        startIcon={<MatchesIcon />}
                        variant="outlined"
                        onClick={() => setListOpen(true)}
                    >
                        Games
                    </BarButton>
                }
                right={
                    <>
                        <BarIconButton
                            aria-label="Undo last ball"
                            disabled={history.length === 0}
                            variant="outlined"
                            onClick={undo}
                        >
                            <UndoIcon />
                        </BarIconButton>
                        <BarButton
                            aria-label={`Turn ${opponent}'s side around`}
                            aria-pressed={flipped}
                            startIcon={<FlipIcon />}
                            variant="outlined"
                            onClick={() => setFlipped(!flipped)}
                        >
                            Flip
                        </BarButton>
                    </>
                }
                subtitle={wins.join(' – ')}
                title={`Game ${games.length + 1}`}
            />
            <Scoreboard
                breaker={gameBreaker(firstBreak, games.length)}
                flipped={flipped}
                game={current}
                note={opponentSent && isFresh ? `${opponent} sent a score. Tap Games to see it.` : undefined}
                opponent={opponent}
                race={race}
                weights={weights}
                wins={wins}
                onChange={changeBall}
            />
            {winner !== null && (
                <ScoreDialog
                    title={`${winner === 1 ? 'You win' : `${opponent} wins`} ${winsMatch ? 'the match' : `game ${games.length + 1}`}`}
                >
                    <FinalScore
                        opponent={opponent}
                        score={winsMatch ? after : [current.player1Score, current.player2Score]}
                    />
                    <Typography align="center" color="text.secondary">
                        {winsMatch
                            ? 'Games won. Check them, then send your score.'
                            : `Balls made this game. Games: ${describe(after)}.`}
                    </Typography>
                    {!winsMatch && nextBreak && (
                        <Typography align="center" fontWeight={700}>
                            {nextBreak} next
                        </Typography>
                    )}
                    <Button size="hero" variant="contained" onClick={finishGame}>
                        {winsMatch ? 'Check and Send' : `Start Game ${games.length + 2}`}
                    </Button>
                    <Button size="large" startIcon={<UndoIcon />} variant="outlined" onClick={undo}>
                        Undo Last Ball
                    </Button>
                </ScoreDialog>
            )}
            {listOpen && (
                <ScoreDialog title="Games" onClose={() => setListOpen(false)}>
                    {games.length > 0 ? (
                        <GameList games={games} opponent={opponent} weights={weights} onFix={fix} />
                    ) : (
                        <Typography color="text.secondary">No games finished yet.</Typography>
                    )}
                    <Button size="large" variant="contained" onClick={() => setListOpen(false)}>
                        Back to Game {games.length + 1}
                    </Button>
                    <Button
                        size="large"
                        variant="outlined"
                        onClick={() => {
                            setListOpen(false)
                            setLag('changing')
                        }}
                    >
                        {firstBreak ? 'Change' : 'Set'} Who Broke First
                    </Button>
                    {seeTheirs}
                    {leave}
                    {!sent && (
                        <Typography align="center" color="text.secondary" variant="body2">
                            Your score is kept on this device.
                        </Typography>
                    )}
                </ScoreDialog>
            )}
            {lag && (
                <LagDialog
                    isChanging={lag === 'changing'}
                    opponent={opponent}
                    onPick={pickFirstBreak}
                    onSkip={() => setLag(null)}
                />
            )}
            {live}
        </ScoreFrame>
    )
}
