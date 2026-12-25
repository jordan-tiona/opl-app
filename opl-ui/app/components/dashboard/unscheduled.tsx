import { Button, Typography } from '@mui/material'

import type { UnscheduledPlayers } from '~/lib'

import { NoShowArticle } from './no-shows.styles'
import { Panel } from './panel'

/** Players who joined after the schedule was made, so they have no matches until there's a new one.
 * Nothing if there are none, which is most of the time. */
export const Unscheduled: React.FC<{
    /** Undefined while they load */
    groups?: UnscheduledPlayers[]
}> = ({ groups }) => {
    if (!groups?.length) {
        return null
    }

    return (
        <Panel
            id="unscheduled"
            subtitle="They get matches once you make a new schedule."
            title="Players Without Matches"
        >
            {groups.map((group) => (
                <NoShowArticle
                    aria-label={`${group.division_name}, ${group.session_name}`}
                    key={`${group.session_id}-${group.division_id}`}
                >
                    <div>
                        <Typography component="h3" variant="h6">
                            {group.player_names.join(', ')}
                        </Typography>
                        <Typography color="text.secondary" variant="body2">
                            {group.division_name} · {group.session_name}
                        </Typography>
                    </div>
                    <Button
                        aria-label={`Go to ${group.session_name} to schedule ${group.division_name}`}
                        href={`/sessions/${group.session_id}`}
                        size="large"
                        variant="outlined"
                    >
                        Go to Session
                    </Button>
                </NoShowArticle>
            ))}
        </Panel>
    )
}
