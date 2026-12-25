import {
    Autocomplete,
    Box,
    Button,
    IconButton,
    Stack,
    TextField,
    Typography,
} from '@mui/material'
import { useEffect, useRef, useState } from 'react'

import { AddIcon, DeleteIcon, SaveIcon } from '~/components/icons'
import { type GameInput, type Player, useSnackbar } from '~/lib'
import { useCompleteMatch } from '~/lib/react-query'

interface GameScore {
    player1Score: number
    player2Score: number
}

interface GameRecorderProps {
    matchId: number
    player1: Player
    player2: Player
    initialGames?: GameScore[]
    weights: [number, number]
    onSubmit?: (games: GameInput[]) => Promise<void>
}

export const GameRecorder: React.FC<GameRecorderProps> = ({
    matchId,
    player1,
    player2,
    initialGames,
    weights: [p1Weight, p2Weight],
    onSubmit,
}: GameRecorderProps) => {
    const completeMatch = useCompleteMatch()
    const { showSnackbar } = useSnackbar()
    const [games, setGames] = useState<GameScore[]>(initialGames ?? [])
    const lastGameRef = useRef<HTMLInputElement>(null)
    const [focusLastGame, setFocusLastGame] = useState(false)

    useEffect(() => {
        if (focusLastGame && lastGameRef.current) {
            lastGameRef.current.focus()
            lastGameRef.current.select()
            setFocusLastGame(false)
        }
    }, [focusLastGame, games.length])

    const addGame = () => {
        setGames((prev) => [...prev, { player1Score: 0, player2Score: 0 }])
        setFocusLastGame(true)
    }

    const removeGame = (index: number) => {
        setGames((prev) => prev.filter((_, i) => i !== index))
    }

    const updateScore = (
        index: number,
        player: 'player1Score' | 'player2Score',
        value: string | number,
    ) => {
        const numValue = Math.max(-3, Number(value) || 0)

        setGames((prev) =>
            prev.map((game, i) => (i === index ? { ...game, [player]: numValue } : game)),
        )
    }

    const isValidGame = (game: GameScore): boolean => {
        const p1AtWeight = game.player1Score === p1Weight && game.player2Score < p2Weight
        const p2AtWeight = game.player2Score === p2Weight && game.player1Score < p1Weight

        return p1AtWeight || p2AtWeight
    }

    const convertToGameInput = (game: GameScore): GameInput => {
        if (game.player1Score === p1Weight) {
            return {
                winner_id: player1.player_id,
                loser_id: player2.player_id,
                balls_remaining: p2Weight - game.player2Score,
            }
        } else {
            return {
                winner_id: player2.player_id,
                loser_id: player1.player_id,
                balls_remaining: p1Weight - game.player1Score,
            }
        }
    }

    const handleSubmit = async () => {
        if (games.length === 0) {
            return
        }

        const gameInputs = games.map(convertToGameInput)

        try {
            if (onSubmit) {
                await onSubmit(gameInputs)
            } else {
                await completeMatch.mutateAsync({ id: matchId, games: gameInputs })
                showSnackbar('Match completed', 'success')
                setGames([])
            }
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to complete match', 'error')
        }
    }

    const allGamesValid = games.length > 0 && games.every(isValidGame)

    return (
        <div>
            <Typography component="h3" sx={{ mb: 1.5 }} variant="h6">
                {onSubmit ? 'Edit Scores' : 'Record Games'}
            </Typography>

            <Box sx={{ display: 'flex', gap: 1, mb: games.length ? 2 : 0 }}>
                <Stack
                    component="ol"
                    spacing={1.5}
                    sx={{ flexGrow: 1, minWidth: 0, maxWidth: { sm: 480 }, m: 0, p: 0 }}
                >
                    {games.map((game, index) => (
                        <Box
                            aria-label={`Game ${index + 1}`}
                            component="li"
                            key={index}
                            sx={{ display: 'flex', alignItems: 'center', gap: 1, listStyle: 'none' }}
                        >
                            <Typography
                                aria-hidden
                                color="text.secondary"
                                sx={{ width: { xs: 16, sm: 64 }, flexShrink: 0 }}
                            >
                                <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                                    Game{' '}
                                </Box>
                                {index + 1}
                            </Typography>
                            {(
                                [
                                    ['player1Score', player1, p1Weight],
                                    ['player2Score', player2, p2Weight],
                                ] as const
                            ).map(([key, player, weight]) => (
                                <Autocomplete
                                    autoSelect
                                    disableClearable
                                    freeSolo
                                    key={key}
                                    options={Array.from({ length: weight + 4 }, (_, i) => String(i - 3))}
                                    renderInput={(params) => (
                                        <TextField
                                            {...params}
                                            error={!isValidGame(game) && game[key] > 0}
                                            inputRef={
                                                key === 'player1Score' && index === games.length - 1
                                                    ? lastGameRef
                                                    : undefined
                                            }
                                            label={player.first_name}
                                        />
                                    )}
                                    sx={{ flex: 1, minWidth: 0, maxWidth: 200 }}
                                    value={String(game[key])}
                                    onChange={(_, value) => updateScore(index, key, value ?? 0)}
                                    onInputChange={(_, value, reason) => {
                                        if (reason === 'input') {
                                            updateScore(index, key, value)
                                        }
                                    }}
                                />
                            ))}
                        </Box>
                    ))}
                </Stack>
                {/* After every score, so that Tab goes from one score to the next */}
                <Stack spacing={1.5}>
                    {games.map((_, index) => (
                        <Box key={index} sx={{ display: 'grid', placeItems: 'center', height: 56 }}>
                            <IconButton
                                aria-label={`Remove game ${index + 1}`}
                                color="error"
                                sx={{ width: 44, height: 44 }}
                                onClick={() => removeGame(index)}
                            >
                                <DeleteIcon />
                            </IconButton>
                        </Box>
                    ))}
                </Stack>
            </Box>

            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, '& > *': { minHeight: 48 } }}>
                <Button startIcon={<AddIcon />} variant="outlined" onClick={addGame}>
                    Add Game
                </Button>
                {games.length > 0 && (
                    <Button
                        disabled={completeMatch.isPending || !allGamesValid}
                        startIcon={<SaveIcon />}
                        variant="contained"
                        onClick={handleSubmit}
                    >
                        {completeMatch.isPending
                            ? 'Saving...'
                            : onSubmit
                              ? 'Save Scores'
                              : 'Complete Match'}
                    </Button>
                )}
            </Box>
        </div>
    )
}
