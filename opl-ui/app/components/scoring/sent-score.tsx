import {
    Alert,
    alpha,
    Button,
    Card,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    Typography,
} from '@mui/material'
import { Link as RouterLink } from 'react-router'

import { CheckCircleIcon, EditIcon, HourglassIcon, WarningIcon } from '~/components/icons'
import {
    describeGame,
    differingGames,
    DISPUTE_RULES,
    type GameInput,
    hoursUntilAdminNotified,
    isMatchWeek,
    type Match,
    type ScoreSubmissionResponse,
} from '~/lib'

interface SentScoreProps {
    match: Match
    /** Missing if it couldn't be loaded */
    submission?: ScoreSubmissionResponse
    playerId: number
    /** The player's own first */
    weights: [number, number]
    /** The opponent's full name */
    opponentName: string
    onChange: () => void
}

/** The player's score, next to their opponent's once both are in, with what's different marked. */
const SentGames: React.FC<Pick<SentScoreProps, 'submission' | 'playerId' | 'weights'>> = ({
    submission,
    playerId,
    weights,
}) => {
    if (!submission?.my_submission) {
        return null
    }

    const mine: GameInput[] = JSON.parse(submission.my_submission.games_json)
    const theirs: GameInput[] | null =
        submission.opponent_submission && JSON.parse(submission.opponent_submission.games_json)
    const different = theirs ? differingGames(mine, theirs) : []
    const describe = (game: GameInput | undefined) =>
        game ? describeGame(game, playerId, weights).text : 'Not played'

    return (
        <Card>
            <Table>
                <TableHead>
                    <TableRow>
                        <TableCell>Game</TableCell>
                        <TableCell>Your score</TableCell>
                        {theirs && <TableCell>Their score</TableCell>}
                    </TableRow>
                </TableHead>
                <TableBody>
                    {Array.from({ length: Math.max(mine.length, theirs?.length ?? 0) }, (_, i) => (
                        <TableRow
                            key={i}
                            sx={{
                                '& td': { fontWeight: different.includes(i) ? 700 : undefined },
                                bgcolor: different.includes(i)
                                    ? (t) => alpha(t.palette.warning.main, 0.2)
                                    : undefined,
                                '&:last-child td': { borderBottom: 0 },
                            }}
                        >
                            <TableCell>{i + 1}</TableCell>
                            <TableCell>{describe(mine[i])}</TableCell>
                            {theirs && <TableCell>{describe(theirs[i])}</TableCell>}
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </Card>
    )
}

/** A match whose score this player can't enter now: they've sent it, or it's settled. */
export const SentScore: React.FC<SentScoreProps> = ({
    match,
    submission,
    playerId,
    weights,
    opponentName,
    onChange,
}) => {
    const mine = submission?.my_submission
    const games = <SentGames playerId={playerId} submission={submission} weights={weights} />
    const home = (
        <Button component={RouterLink} size="large" to="/profile" variant="contained">
            Back to Home
        </Button>
    )
    const homeOutlined = (
        <Button component={RouterLink} size="large" to="/profile" variant="outlined">
            Back to Home
        </Button>
    )

    if (match.incompleted) {
        return (
            <Stack spacing={2}>
                <Alert icon={<WarningIcon />} severity="error">
                    {match.dispute_outcome === 'voided'
                        ? "This match was voided: you disagreed on who won a game, and it wasn't sorted out within 24 hours, so you each got a strike. If you think that's a mistake, message the league admin."
                        : 'This match was marked as not played.'}
                </Alert>
                {match.dispute_outcome === 'voided' && games}
                {home}
            </Stack>
        )
    }

    if (match.score_status === 'confirmed' || mine?.status === 'confirmed' || match.completed) {
        return (
            <Stack spacing={2}>
                <Alert icon={<CheckCircleIcon />} severity="success">
                    {match.completed
                        ? 'This match is complete.'
                        : 'Score confirmed. You can now pay your dues.'}
                </Alert>
                {home}
            </Stack>
        )
    }

    if (match.score_status === 'disputed' || mine?.status === 'disputed') {
        return (
            <Stack spacing={2}>
                <Alert icon={<WarningIcon />} severity="warning">
                    Scores couldn't be resolved and an admin has been notified.
                </Alert>
                {games}
                {home}
            </Stack>
        )
    }

    if (mine?.status === 'needs_review') {
        const hoursLeft = hoursUntilAdminNotified(mine.needs_review_since)

        return (
            <Stack spacing={2}>
                <Alert icon={<WarningIcon />} severity="warning">
                    <Typography gutterBottom fontWeight={600}>
                        Your scores don't match {opponentName}'s. Talk it over and fix yours if
                        it's wrong.
                    </Typography>
                    <Typography variant="body2">
                        {hoursLeft !== null && hoursLeft > 0
                            ? `If it's not sorted out in ${hoursLeft}h:`
                            : "It's being settled by the rules:"}
                    </Typography>
                    <Stack component="ul" spacing={0.5} sx={{ m: 0, mt: 0.5, pl: 2.5 }}>
                        {DISPUTE_RULES.map((rule) => (
                            <Typography component="li" key={rule} variant="body2">
                                {rule}
                            </Typography>
                        ))}
                    </Stack>
                </Alert>
                {games}
                <Button size="hero" startIcon={<EditIcon />} variant="contained" onClick={onChange}>
                    Fix My Score
                </Button>
                {homeOutlined}
            </Stack>
        )
    }

    return (
        <Stack spacing={2}>
            <Alert icon={<HourglassIcon />} severity="info">
                Score sent. Waiting for {opponentName} to accept it.
            </Alert>
            {games}
            {home}
            {isMatchWeek(match.scheduled_date) && (
                <Button
                    size="large"
                    startIcon={<EditIcon />}
                    variant="outlined"
                    onClick={onChange}
                >
                    Change My Score
                </Button>
            )}
        </Stack>
    )
}
