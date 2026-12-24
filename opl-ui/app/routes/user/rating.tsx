import { Box, Typography } from '@mui/material'

import { BackButton } from '~/components/common'
import { PlayerPage, RatingHistoryCard } from '~/components/profile'
import { ratingHistory } from '~/lib'
import { useGames } from '~/lib/react-query'

const History: React.FC<{ playerId: number }> = ({ playerId }) => {
    const { data: games } = useGames({ player_id: playerId })

    return games ? <RatingHistoryCard ratingHistory={ratingHistory(games, playerId)} /> : null
}

/** A player's rating, and how it got there. */
export const RatingPage: React.FC = () => (
    <PlayerPage>
        {({ player, isOwn, pathTo }) => (
            <>
                <BackButton fallback={pathTo('/profile')} />
                <Typography component="h1" variant="h4">
                    {isOwn ? 'Your Rating' : `${player.first_name}'s Rating`}
                </Typography>
                <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1.5, mb: 2.5 }}>
                    <Typography
                        color="primary.main"
                        component="p"
                        sx={{ fontSize: '4.4rem' }}
                        variant="h1"
                    >
                        {player.rating}
                    </Typography>
                    <Typography color="text.secondary">
                        after {player.games_played} {player.games_played === 1 ? 'game' : 'games'}
                    </Typography>
                </Box>
                <History playerId={player.player_id} />
            </>
        )}
    </PlayerPage>
)

export default RatingPage
