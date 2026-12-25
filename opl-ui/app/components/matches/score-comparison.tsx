import {
    Box,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    Typography,
} from '@mui/material'

import {
    describeGame,
    differingGames,
    type GameInput,
    type MatchScoreSubmission,
    type Player,
} from '~/lib'

import { Comparison, Differs, GameRow, Winner } from './score-comparison.styles'

/** The games each player entered, or null for one who hasn't. */
export const getEntries = (
    submissions: MatchScoreSubmission[],
    playerIds: [number, number],
): [GameInput[] | null, GameInput[] | null] =>
    playerIds.map((id) => {
        const submission = submissions.find((s) => s.submitted_by_player_id === id)

        return submission ? (JSON.parse(submission.games_json) as GameInput[]) : null
    }) as [GameInput[] | null, GameInput[] | null]

/** Who won a game, and the balls, the winner's first. */
export const EnteredGame: React.FC<{
    game: GameInput
    players: [Player, Player]
    weights: [number, number]
}> = ({ game, players, weights }) => {
    const winner = game.winner_id === players[0].player_id ? 0 : 1
    const theirWeights: [number, number] = winner === 0 ? weights : [weights[1], weights[0]]

    return (
        <>
            <Winner accent={winner === 0 ? 'primary' : 'info'}>
                {players[winner].first_name}
            </Winner>{' '}
            <Box component="span" sx={{ whiteSpace: 'nowrap' }}>
                {describeGame(game, game.winner_id, theirWeights).score}
            </Box>
        </>
    )
}

interface ScoreComparisonProps {
    players: [Player, Player]
    weights: [number, number]
    entries: [GameInput[] | null, GameInput[] | null]
    /** Leaves out the games they agree on, when there are any they don't */
    onlyDifferent?: boolean
}

/** What each player entered, side by side: who won each game, and the balls, the winner's first. */
export const ScoreComparison: React.FC<ScoreComparisonProps> = ({
    players,
    weights,
    entries,
    onlyDifferent = false,
}) => {
    const [first, second] = entries
    const different = first && second ? differingGames(first, second) : []
    const all = Array.from({ length: Math.max(first?.length ?? 0, second?.length ?? 0) }, (_, i) => i)
    const rows = onlyDifferent && different.length > 0 ? different : all

    const renderGame = (games: GameInput[] | null, i: number) => {
        const game = games?.[i]

        if (!game) {
            return (
                <Typography color="text.secondary" component="span" variant="body2">
                    {games ? 'Not played' : 'Not entered'}
                </Typography>
            )
        }

        return <EnteredGame game={game} players={players} weights={weights} />
    }

    return (
        <Comparison>
            <TableHead>
                <TableRow>
                    <TableCell sx={{ width: 64 }}>Game</TableCell>
                    {players.map((p) => (
                        <TableCell key={p.player_id}>{p.first_name} entered</TableCell>
                    ))}
                </TableRow>
            </TableHead>
            <TableBody>
                {rows.map((i) => {
                    const isDifferent = !onlyDifferent && different.includes(i)

                    return (
                        <GameRow different={isDifferent} key={i}>
                            <TableCell>
                                {i + 1}
                                {isDifferent && <Differs>differs</Differs>}
                            </TableCell>
                            <TableCell>{renderGame(first, i)}</TableCell>
                            <TableCell>{renderGame(second, i)}</TableCell>
                        </GameRow>
                    )
                })}
            </TableBody>
        </Comparison>
    )
}
