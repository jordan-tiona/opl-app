import { Box, CircularProgress, Typography } from '@mui/material'

import { BackButton, PageTabs } from '~/components/common'
import { MatchRows, PlayerMatchRow, PlayerPage, usePlayerMatches } from '~/components/profile'
import { groupBySession, groupPlayerMatches, type Player, useUrlTab } from '~/lib'

const TABS = ['upcoming', 'played'] as const

const PlayerMatches: React.FC<{ player: Player; isOwn: boolean }> = ({ player, isOwn }) => {
    const [tab, setTab] = useUrlTab(TABS)
    const data = usePlayerMatches(player)
    const groups = groupBySession(groupPlayerMatches(data.matches)[tab])

    return (
        <>
            {data.dialogs}
            <PageTabs
                tabs={[
                    { value: 'upcoming', label: 'Upcoming' },
                    { value: 'played', label: 'Played' },
                ]}
                value={tab}
                onChange={setTab}
            />
            {data.isLoading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
                    <CircularProgress />
                </Box>
            ) : groups.length === 0 ? (
                <Typography color="text.secondary">
                    {tab === 'upcoming'
                        ? 'No upcoming matches.'
                        : "Matches show here after you've played them."}
                </Typography>
            ) : (
                <>
                    {tab === 'upcoming' && (
                        <Typography color="text.secondary" sx={{ mb: 2 }} variant="body2">
                            Balls to win a game:{' '}
                            <Box component="strong" sx={{ color: 'primary.main' }}>
                                you
                            </Box>{' '}
                            and{' '}
                            <Box component="strong" sx={{ color: 'info.main' }}>
                                them
                            </Box>
                            . Weights can change until the match week starts.
                        </Typography>
                    )}
                    {groups.map(({ sessionId, matches }) => (
                        <Box component="section" key={sessionId} sx={{ mb: 3 }}>
                            <Typography component="h2" sx={{ mb: 1 }} variant="h6">
                                {data.sessionOf(matches[0])?.name}
                            </Typography>
                            <MatchRows>
                                {matches.map((match) => (
                                    <PlayerMatchRow
                                        data={data}
                                        isOwn={isOwn}
                                        key={match.match_id}
                                        match={match}
                                        playerId={player.player_id}
                                    />
                                ))}
                            </MatchRows>
                        </Box>
                    ))}
                </>
            )}
        </>
    )
}

/** Every match a player has, with what the home page has no room for. */
export const PlayerMatchesPage: React.FC = () => (
    <PlayerPage>
        {({ player, isOwn, pathTo }) => (
            <Box sx={{ maxWidth: 760 }}>
                <BackButton fallback={pathTo('/profile')} />
                <Typography component="h1" sx={{ mb: 1.5 }} variant="h4">
                    {isOwn ? 'Your Matches' : `${player.first_name}'s Matches`}
                </Typography>
                <PlayerMatches isOwn={isOwn} player={player} />
            </Box>
        )}
    </PlayerPage>
)

export default PlayerMatchesPage
