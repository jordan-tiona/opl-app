import { Typography } from '@mui/material'

import { LinkCard } from '~/components/common'
import type { Division } from '~/lib'
import { useDivisionPlayers, useSessions } from '~/lib/react-query'

import { DAYS_OF_WEEK } from './day-field'

export const DivisionCard: React.FC<{ division: Division }> = ({ division }) => {
    const { data: players } = useDivisionPlayers(division.division_id)
    const { data: sessions } = useSessions()
    const playing = sessions?.filter(
        (s) => s.active && s.division_ids.includes(division.division_id),
    )

    return (
        <LinkCard
            backLabel="Divisions"
            title={division.name}
            to={`/divisions/${division.division_id}`}
        >
            <Typography>
                {division.day_of_week === null
                    ? 'Flexible schedule'
                    : `${DAYS_OF_WEEK[division.day_of_week]}s`}
                {players && ` · ${players.length} ${players.length === 1 ? 'player' : 'players'}`}
            </Typography>
            {playing && (
                <Typography color="text.secondary">
                    {playing.length > 0
                        ? `Playing in ${playing.map((s) => s.name).join(' and ')}`
                        : 'Not in an active session'}
                </Typography>
            )}
        </LinkCard>
    )
}
