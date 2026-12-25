import { Box, Typography } from '@mui/material'

import { RatingChange } from '~/components/common'
import { describeGame, type Game, getWeights, type Match } from '~/lib'

/** Each game of a match from the player's side, and what the match did to their rating. */
export const MatchGames: React.FC<{ match: Match; games: Game[]; playerId: number }> = ({
    match,
    games,
    playerId,
}) => {
    const weights = getWeights(match, playerId)
    // Games entered again all have the same date, so the API may not send them in order
    const inOrder = [...games].sort((a, b) => a.game_id - b.game_id)
    const rows = inOrder.map((game) => {
        const { won, text } = describeGame(game, playerId, weights)

        return {
            id: game.game_id,
            text,
            before: won ? game.winner_rating : game.loser_rating,
            change: won ? game.winner_rating_change : game.loser_rating_change,
        }
    })
    // The match's own rating isn't updated when an earlier match's scores are edited
    const before = rows.at(0)?.before
    const total = rows.reduce((sum, { change }) => sum + change, 0)

    return (
        <>
            <Box component="ol" sx={{ m: 0, p: 0, listStyle: 'none' }}>
                {rows.map(({ id, text, change }, i) => (
                    <Box
                        component="li"
                        key={id}
                        sx={{ display: 'flex', alignItems: 'baseline', gap: 1.5, py: 0.75 }}
                    >
                        <Typography color="text.secondary" sx={{ minWidth: 60 }} variant="body2">
                            Game {i + 1}
                        </Typography>
                        <Typography fontWeight={600} sx={{ flexGrow: 1 }}>
                            {text}
                        </Typography>
                        <RatingChange change={change} />
                    </Box>
                ))}
            </Box>
            {before !== undefined && (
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
                    <RatingChange change={total} fontWeight={700} />
                </Box>
            )}
        </>
    )
}
