import {
    alpha,
    Box,
    Table,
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
            <Box component="span" sx={{ color: winner === 0 ? 'primary.main' : 'info.main' }}>
                {players[winner].first_name}
            </Box>{' '}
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
        <Table
            sx={{
                tableLayout: 'fixed',
                '& th, & td': { px: 1, py: 1.1, overflowWrap: 'anywhere' },
                '& td': { fontWeight: 700, fontSize: '1rem' },
                '& tr:last-child td': { borderBottom: 0 },
            }}
        >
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
                        <TableRow
                            key={i}
                            sx={{
                                bgcolor: isDifferent
                                    ? (t) => alpha(t.palette.warning.main, 0.2)
                                    : undefined,
                            }}
                        >
                            <TableCell>
                                {i + 1}
                                {isDifferent && (
                                    <Typography
                                        component="span"
                                        sx={{ display: 'block', lineHeight: 1.2 }}
                                        variant="caption"
                                    >
                                        differs
                                    </Typography>
                                )}
                            </TableCell>
                            <TableCell>{renderGame(first, i)}</TableCell>
                            <TableCell>{renderGame(second, i)}</TableCell>
                        </TableRow>
                    )
                })}
            </TableBody>
        </Table>
    )
}
