import { Button, Typography } from '@mui/material'
import { useState } from 'react'

import { MatchChatButton, NoShowDialog } from '~/components/matches'
import { formatDay, formatWeekRange, type NoShowCase, type Player } from '~/lib'

import { NoShowArticle, Note } from './no-shows.styles'
import { Panel } from './panel'

interface NoShowsProps {
    /** Undefined while they load */
    cases?: NoShowCase[]
    /** Every player, removed ones too */
    players?: Player[]
}

const Case: React.FC<{ noShow: NoShowCase; player1: Player; player2: Player }> = ({
    noShow: { match, reports },
    player1,
    player2,
}) => {
    const [deciding, setDeciding] = useState(false)
    const names = [player1, player2].map((p) => `${p.first_name} ${p.last_name}`).join(' vs ')

    return (
        <NoShowArticle aria-label={names}>
            <div>
                <Typography component="h3" variant="h6">
                    {names}
                </Typography>
                <Typography color="text.secondary" variant="body2">
                    Week of {formatWeekRange(match.scheduled_date)}
                </Typography>
            </div>
            {reports.map(({ reporter_id, note, created_at }) => {
                const [reporter, other] =
                    reporter_id === player1.player_id ? [player1, player2] : [player2, player1]

                return (
                    <div key={reporter_id}>
                        <Typography>
                            On {formatDay(created_at)}, <strong>{reporter.first_name}</strong> said{' '}
                            {other.first_name} didn't answer or show up.
                        </Typography>
                        {note && <Note>{note}</Note>}
                    </div>
                )
            })}
            {match.score_status === 'pending' && (
                <Typography>
                    One of them has sent a score, and the other hasn't accepted it.
                </Typography>
            )}
            <MatchChatButton matchId={match.match_id} />
            <Button
                aria-label={`Decide: ${names}`}
                size="large"
                variant="contained"
                onClick={() => setDeciding(true)}
            >
                Decide
            </Button>
            {deciding && (
                <NoShowDialog
                    isReported
                    match={match}
                    player1={player1}
                    player2={player2}
                    onClose={() => setDeciding(false)}
                />
            )}
        </NoShowArticle>
    )
}

/** Matches where a player says the other one didn't answer or show up. Nothing if there are none,
 * which is most weeks. */
export const NoShows: React.FC<NoShowsProps> = ({ cases, players }) => {
    if (!cases?.length || !players) {
        return null
    }

    return (
        <Panel id="no-shows" title={`No-Shows (${cases.length})`}>
            {cases.map((noShow) => {
                const [player1, player2] = [noShow.match.player1_id, noShow.match.player2_id].map(
                    (id) => players.find((p) => p.player_id === id),
                )

                return (
                    player1 &&
                    player2 && (
                        <Case
                            key={noShow.match.match_id}
                            noShow={noShow}
                            player1={player1}
                            player2={player2}
                        />
                    )
                )
            })}
        </Panel>
    )
}
