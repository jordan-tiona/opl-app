import { Button } from '@mui/material'

import { EditIcon } from '~/components/icons'
import { type GameScore, gameWinner } from '~/lib'

import {
    FinalScores,
    GameBalls,
    GameItem,
    GameItems,
    GameNumber,
    GameResult,
    GameSummary,
    PlayerScore,
    ScoreName,
    ScoreNumber,
    type Tone,
} from './game-list.styles'

/** With a real minus sign, which is as wide as a digit */
const formatBalls = (balls: number) => String(balls).replace('-', '−')

const describeResult = (winner: 1 | 2 | null, opponent: string): [Tone, string] => {
    if (winner === null) {
        return ['warning', 'Not finished']
    }

    return winner === 1 ? ['primary', 'You won'] : ['info', `${opponent} won`]
}

/** The games of a score, each with a button to fix it if they're being entered. */
export const GameList: React.FC<{
    games: GameScore[]
    weights: [number, number]
    opponent: string
    onFix?: (index: number) => void
}> = ({ games, weights, opponent, onFix }) => (
    <GameItems>
        {games.map((game, i) => {
            const [tone, result] = describeResult(gameWinner(game, ...weights), opponent)

            return (
                <GameItem key={i}>
                    <GameNumber>{i + 1}</GameNumber>
                    <GameSummary>
                        <GameResult tone={tone}>{result}</GameResult>
                        <GameBalls>
                            You {formatBalls(game.player1Score)} · {opponent}{' '}
                            {formatBalls(game.player2Score)}
                        </GameBalls>
                    </GameSummary>
                    {onFix && (
                        <Button
                            aria-label={`Fix game ${i + 1}`}
                            startIcon={<EditIcon />}
                            sx={{ minHeight: 48 }}
                            variant="outlined"
                            onClick={() => onFix(i)}
                        >
                            Fix
                        </Button>
                    )}
                </GameItem>
            )
        })}
    </GameItems>
)

/** Two numbers side by side, the player's in gold and their opponent's in blue. */
export const FinalScore: React.FC<{ score: [number, number]; opponent: string }> = ({
    score,
    opponent,
}) => (
    <FinalScores>
        <PlayerScore tone="primary">
            <ScoreNumber>{formatBalls(score[0])}</ScoreNumber>
            <ScoreName>You</ScoreName>
        </PlayerScore>
        <PlayerScore tone="info">
            <ScoreNumber>{formatBalls(score[1])}</ScoreNumber>
            <ScoreName>{opponent}</ScoreName>
        </PlayerScore>
    </FinalScores>
)
