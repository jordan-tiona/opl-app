import { Button, Stack, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router'

import { CheckIcon } from '~/components/icons'
import { type GameScore, tallyGames } from '~/lib'

import { FinalScore, GameList } from './game-list'

interface ReceivedScoreProps {
    /** With this player's balls first */
    games: GameScore[]
    /** The player's own first */
    weights: [number, number]
    race: number
    /** Their first name */
    opponent: string
    isAccepting: boolean
    onAccept: () => void
    /** Not there once the week is over, when a new score can't be sent */
    onEnterOwn?: () => void
}

/** The score the opponent sent, to check game by game and accept. */
export const ReceivedScore: React.FC<ReceivedScoreProps> = ({
    games,
    weights,
    race,
    opponent,
    isAccepting,
    onAccept,
    onEnterOwn,
}) => {
    const { p1Wins, p2Wins } = tallyGames(games, ...weights, race)

    return (
        <Stack spacing={2} sx={{ maxWidth: 520 }}>
            <Typography component="h1" sx={{ overflowWrap: 'anywhere' }} variant="h4">
                Check {opponent}'s score
            </Typography>
            <FinalScore opponent={opponent} score={[p1Wins, p2Wins]} />
            <GameList games={games} opponent={opponent} weights={weights} />
            <Typography color="text.secondary">
                {onEnterOwn
                    ? "Check every game. If one isn't right, enter your own score instead. Once you accept, only the admin can change it."
                    : "Check every game. The week is over, so if one isn't right, message the league admin. Once you accept, only the admin can change it."}
            </Typography>
            <Button
                disabled={isAccepting}
                size="hero"
                startIcon={<CheckIcon />}
                variant="contained"
                onClick={onAccept}
            >
                {isAccepting ? 'Accepting...' : 'Accept Score'}
            </Button>
            {onEnterOwn && (
                <Button size="large" variant="outlined" onClick={onEnterOwn}>
                    Enter My Own
                </Button>
            )}
            <Button component={RouterLink} size="large" to="/profile">
                Back to Home
            </Button>
        </Stack>
    )
}
