import type { Game } from './types'

/** A player's rating after each game, oldest first. */
export const ratingHistory = (
    games: Game[],
    playerId: number,
): { gameNumber: number; rating: number }[] =>
    [...games]
        .sort((a, b) => new Date(a.played_date).getTime() - new Date(b.played_date).getTime())
        .map((game, i) => ({
            gameNumber: i + 1,
            rating:
                game.winner_id === playerId
                    ? game.winner_rating + game.winner_rating_change
                    : game.loser_rating + game.loser_rating_change,
        }))
