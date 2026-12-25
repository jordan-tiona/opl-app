import { TableBody, TableCell, TableHead, TableRow } from '@mui/material'

import { RatingChange } from '~/components/common'
import type { Game, Match, Player } from '~/lib'

import { Balls, NewRating, Results } from './game-results.styles'

interface GameResultsProps {
    games: Game[]
    match: Match
    players: Player[]
}

/** Each game's balls, and what it did to both players' ratings. */
export const GameResults: React.FC<GameResultsProps> = ({ games, match, players }) => {
    const sides = [
        { id: match.player1_id, weight: match.player1_weight },
        { id: match.player2_id, weight: match.player2_weight ?? 8 },
    ].map((side) => ({ ...side, player: players.find((p) => p.player_id === side.id) }))

    return (
        <Results>
            <TableHead>
                <TableRow>
                    <TableCell>Game</TableCell>
                    {sides.map(({ id, player }) => (
                        <TableCell key={id}>{player?.first_name ?? 'Unknown'}</TableCell>
                    ))}
                </TableRow>
            </TableHead>
            <TableBody>
                {games.map((game, i) => (
                    <TableRow key={game.game_id}>
                        <TableCell sx={{ color: 'text.secondary' }}>{i + 1}</TableCell>
                        {sides.map(({ id, weight }) => {
                            const won = game.winner_id === id
                            // The match's own weights, which the balls left were counted from
                            const balls = won ? weight : weight - game.balls_remaining
                            const change = won
                                ? game.winner_rating_change
                                : game.loser_rating_change
                            const before = won ? game.winner_rating : game.loser_rating

                            return (
                                <TableCell key={id}>
                                    <Balls won={won}>{String(balls).replace('-', '−')}</Balls>
                                    <NewRating>
                                        {before + change}{' '}
                                        <RatingChange change={change} variant="body2" />
                                    </NewRating>
                                </TableCell>
                            )
                        })}
                    </TableRow>
                ))}
            </TableBody>
        </Results>
    )
}
