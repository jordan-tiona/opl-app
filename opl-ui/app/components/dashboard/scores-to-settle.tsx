import type { Division, Match, Player } from '~/lib'

import { Panel, PanelEmpty } from './panel'
import { SettleCase } from './settle-case'

interface ScoresToSettleProps {
    /** Undefined while they load */
    matches?: Match[]
    /** Every player, removed ones too */
    players?: Player[]
    divisions?: Division[]
}

/**
 * Matches waiting on the admin: scores the players couldn't agree on, ones the rules voided this
 * past week, and ones that can't be finished because a player was removed.
 */
export const ScoresToSettle: React.FC<ScoresToSettleProps> = ({ matches, players, divisions }) => {
    const isLoading = !matches || !players

    return (
        <Panel
            id="scores"
            title={`Scores to Settle${matches?.length ? ` (${matches.length})` : ''}`}
        >
            {isLoading || matches.length === 0 ? (
                <PanelEmpty loading={isLoading}>Nothing to settle.</PanelEmpty>
            ) : (
                matches.map((match) => {
                    const [player1, player2] = [match.player1_id, match.player2_id].map((id) =>
                        players.find((p) => p.player_id === id),
                    )

                    return (
                        player1 &&
                        player2 && (
                            <SettleCase
                                divisionName={
                                    divisions?.find((d) => d.division_id === match.division_id)?.name
                                }
                                key={match.match_id}
                                match={match}
                                player1={player1}
                                player2={player2}
                            />
                        )
                    )
                })
            )}
        </Panel>
    )
}
