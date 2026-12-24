import { Box, Typography } from '@mui/material'

import { type Game, getWeights, type Match } from '~/lib'

const signed = (change: number) => (change > 0 ? `+${change}` : `${change}`.replace('-', '−'))

const changeColor = (change: number) =>
    change > 0 ? 'success.main' : change < 0 ? 'error.main' : 'text.secondary'

/** Each game of a match from the player's side, and what the match did to their rating. */
export const MatchGames: React.FC<{ match: Match; games: Game[]; playerId: number }> = ({
    match,
    games,
    playerId,
}) => {
    const [myWeight, theirWeight] = getWeights(match, playerId)
    const before = match.player1_id === playerId ? match.player1_rating : match.player2_rating
    const rows = games.map((game) => {
        const won = game.winner_id === playerId

        return {
            id: game.game_id,
            won,
            // The winner reached their weight, and the loser was this many balls short
            balls: won
                ? [myWeight, theirWeight - game.balls_remaining]
                : [myWeight - game.balls_remaining, theirWeight],
            change: won ? game.winner_rating_change : game.loser_rating_change,
        }
    })
    const total = rows.reduce((sum, { change }) => sum + change, 0)

    return (
        <>
            <Box component="ol" sx={{ m: 0, p: 0, listStyle: 'none' }}>
                {rows.map(({ id, won, balls, change }, i) => (
                    <Box
                        component="li"
                        key={id}
                        sx={{ display: 'flex', alignItems: 'baseline', gap: 1.5, py: 0.75 }}
                    >
                        <Typography color="text.secondary" sx={{ minWidth: 60 }} variant="body2">
                            Game {i + 1}
                        </Typography>
                        <Typography fontWeight={600} sx={{ flexGrow: 1 }}>
                            {won ? 'Won' : 'Lost'} {balls.join(' to ').replaceAll('-', '−')}
                        </Typography>
                        <Typography color={changeColor(change)} fontWeight={600}>
                            {signed(change)}
                        </Typography>
                    </Box>
                ))}
            </Box>
            {before !== null && (
                <Box
                    sx={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 1.5,
                        mt: 0.75,
                        pt: 1.25,
                        borderTop: 1,
                        borderColor: 'divider',
                    }}
                >
                    <Typography color="text.secondary">
                        Your rating went from {before} to {before + total}
                    </Typography>
                    <Typography color={changeColor(total)} fontWeight={700}>
                        {signed(total)}
                    </Typography>
                </Box>
            )}
        </>
    )
}
