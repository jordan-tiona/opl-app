import { Box, Button, Typography } from '@mui/material'

import { EditIcon } from '~/components/icons'
import { type GameScore, gameWinner } from '~/lib'

/** The games of a score, each with a button to fix it if they're being entered. */
export const GameList: React.FC<{
    games: GameScore[]
    weights: [number, number]
    opponent: string
    onFix?: (index: number) => void
}> = ({ games, weights, opponent, onFix }) => (
    <Box
        component="ol"
        sx={{ display: 'flex', flexDirection: 'column', gap: 1, m: 0, p: 0, listStyle: 'none' }}
    >
        {games.map((game, i) => {
            const winner = gameWinner(game, ...weights)

            return (
                <Box
                    component="li"
                    key={i}
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1.5,
                        minHeight: 62,
                        py: 0.75,
                        pl: 1.75,
                        pr: 0.75,
                        border: 1,
                        borderColor: 'divider',
                        borderRadius: 3.5,
                        bgcolor: 'background.raised',
                    }}
                >
                    <Typography
                        color="text.secondary"
                        component="span"
                        sx={{ minWidth: 14 }}
                        variant="h6"
                    >
                        {i + 1}
                    </Typography>
                    <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                        <Typography
                            color={
                                winner === 1
                                    ? 'primary.main'
                                    : winner === 2
                                      ? 'info.main'
                                      : 'warning.main'
                            }
                            fontWeight={700}
                        >
                            {winner === 1
                                ? 'You won'
                                : winner === 2
                                  ? `${opponent} won`
                                  : 'Not finished'}
                        </Typography>
                        <Typography color="text.secondary" variant="body2">
                            You {String(game.player1Score).replace('-', '−')} · {opponent}{' '}
                            {String(game.player2Score).replace('-', '−')}
                        </Typography>
                    </Box>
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
                </Box>
            )
        })}
    </Box>
)

/** Two numbers side by side, the player's in gold and their opponent's in blue. */
export const FinalScore: React.FC<{ score: [number, number]; opponent: string }> = ({
    score,
    opponent,
}) => (
    <Box sx={{ display: 'flex', justifyContent: 'center', gap: 3.5, textAlign: 'center' }}>
        {(
            [
                ['You', score[0], 'primary.main'],
                [opponent, score[1], 'info.main'],
            ] as const
        ).map(([name, value, color]) => (
            <Box key={color} sx={{ minWidth: 0 }}>
                <Typography color={color} component="p" sx={{ fontSize: '3.4rem' }} variant="h1">
                    {String(value).replace('-', '−')}
                </Typography>
                <Typography noWrap color={color} component="p" variant="h6">
                    {name}
                </Typography>
            </Box>
        ))}
    </Box>
)
