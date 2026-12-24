import { Typography } from '@mui/material'

import { BackButton, PageTabs } from '~/components/common'
import { CompletedMatches, PlayerPage, UpcomingMatches } from '~/components/profile'
import { groupPlayerMatches, type Player, useUrlTab } from '~/lib'
import { useAllPlayers, useMatches, usePlayerPayments, useSessions } from '~/lib/react-query'

const TABS = ['upcoming', 'played'] as const

const PlayerMatches: React.FC<{ player: Player }> = ({ player }) => {
    const [tab, setTab] = useUrlTab(TABS)
    const { data: matches, isLoading } = useMatches({ player_id: player.player_id })
    const { data: players } = useAllPlayers()
    const { data: payments } = usePlayerPayments(player.player_id)
    const { data: sessions } = useSessions({ include_deleted: true })
    const { upcoming, completed } = groupPlayerMatches(matches ?? [])
    const shared = { isLoading, payments, player, players, sessions }

    return (
        <>
            <PageTabs
                tabs={[
                    { value: 'upcoming', label: 'Upcoming' },
                    { value: 'played', label: 'Played' },
                ]}
                value={tab}
                onChange={setTab}
            />
            {tab === 'upcoming' ? (
                <UpcomingMatches matches={upcoming} {...shared} />
            ) : (
                <CompletedMatches matches={completed} {...shared} />
            )}
        </>
    )
}

/** Every match a player has, with what the home page has no room for. */
export const PlayerMatchesPage: React.FC = () => (
    <PlayerPage>
        {({ player, isOwn, pathTo }) => (
            <>
                <BackButton fallback={pathTo('/profile')} />
                <Typography component="h1" sx={{ mb: 1 }} variant="h4">
                    {isOwn ? 'Your Matches' : `${player.first_name}'s Matches`}
                </Typography>
                <PlayerMatches player={player} />
            </>
        )}
    </PlayerPage>
)

export default PlayerMatchesPage
