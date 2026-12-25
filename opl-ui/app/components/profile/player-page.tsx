import { Alert, Box, Button, CircularProgress, Typography } from '@mui/material'
import { Link as RouterLink, useSearchParams } from 'react-router'

import { backTo, type Player, useAuth } from '~/lib'
import { usePlayer } from '~/lib/react-query'

interface PlayerPageContext {
    player: Player
    /** False for an admin viewing the page as the player */
    isOwn: boolean
    /** Links to another of the player's pages, still as the same player */
    pathTo: (path: string, params?: Record<string, string>) => string
}

/**
 * A page about the signed-in player's own matches. Admins can open one as any player, from the
 * player's page, which puts the player in the URL.
 */
export const PlayerPage: React.FC<{
    children: (context: PlayerPageContext) => React.ReactNode
}> = ({ children }) => {
    const { user } = useAuth()
    const [searchParams] = useSearchParams()
    const viewedId = user?.is_admin ? Number(searchParams.get('player_id')) || null : null
    const playerId = viewedId ?? user?.player_id ?? 0
    const { data: player, isLoading } = usePlayer(playerId)

    if (!playerId) {
        return (
            <Box sx={{ textAlign: 'center', py: 8 }}>
                <Typography color="text.secondary" variant="h5">
                    No player profile linked to your account.
                </Typography>
                <Typography color="text.secondary" sx={{ mt: 1 }} variant="body1">
                    Contact the league administrator to link your account to a player.
                </Typography>
            </Box>
        )
    }

    if (isLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
                <CircularProgress />
            </Box>
        )
    }

    if (!player) {
        return (
            <Typography color="text.secondary" sx={{ textAlign: 'center', py: 8 }} variant="h5">
                Player not found.
            </Typography>
        )
    }

    const pathTo = (path: string, params: Record<string, string> = {}) => {
        const search = new URLSearchParams({
            ...params,
            ...(viewedId && { player_id: String(viewedId) }),
        }).toString()

        return search ? `${path}?${search}` : path
    }

    return (
        <Box sx={{ maxWidth: 1120 }}>
            {viewedId && (
                <Alert
                    action={
                        <Button
                            replace
                            color="inherit"
                            component={RouterLink}
                            size="small"
                            to={`/players/${viewedId}`}
                            // Going back from there would return to viewing as the player
                            {...backTo('Players', '/players')}
                        >
                            Exit
                        </Button>
                    }
                    severity="info"
                    sx={{ mb: 2 }}
                >
                    Viewing as {player.first_name} {player.last_name}
                </Alert>
            )}
            {children({ player, isOwn: !viewedId || viewedId === user?.player_id, pathTo })}
        </Box>
    )
}
