import { Chip, Typography } from '@mui/material'

import { LinkCard } from '~/components/common'
import { formatSessionDates, formatTimeOfDay, type Session } from '~/lib'
import { useMatches } from '~/lib/react-query'

export const SessionCard: React.FC<{ session: Session; divisionNames?: string }> = ({
    session,
    divisionNames,
}) => {
    const { data } = useMatches({ session_id: session.session_id })
    const matches = data?.filter((m) => !m.is_bye)
    const played = matches?.filter((m) => m.completed).length

    return (
        <LinkCard
            backLabel="Sessions"
            chip={session.active && <Chip color="success" label="Active" size="small" />}
            title={session.name}
            to={`/sessions/${session.session_id}`}
        >
            <Typography>{formatSessionDates(session)}</Typography>
            <Typography color="text.secondary">{divisionNames}</Typography>
            <Typography color="text.secondary">
                {[
                    session.dues > 0 ? `$${session.dues} dues` : 'No dues',
                    session.match_time && formatTimeOfDay(session.match_time),
                    !!matches?.length && `${played} of ${matches.length} matches played`,
                ]
                    .filter(Boolean)
                    .join(' · ')}
            </Typography>
        </LinkCard>
    )
}
