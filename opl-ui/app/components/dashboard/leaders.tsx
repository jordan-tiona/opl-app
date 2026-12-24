import { Table, TableBody, TableCell, TableHead, TableRow } from '@mui/material'

import { srOnly } from '~/components/common'
import type { Division, Player, Session } from '~/lib'
import { useDivisionPlayers, useScores } from '~/lib/react-query'

import { Panel } from './panel'

interface Leader {
    player: Player
    /** The numbers after the name, the main one first */
    values: (string | number)[]
}

/** Players in order, best first. */
const LeaderTable: React.FC<{ columns: string[]; leaders: Leader[] }> = ({ columns, leaders }) => (
    <Table
        sx={{
            mt: 1,
            '& th, & td': { px: 0, py: 1.25, fontVariantNumeric: 'tabular-nums' },
            '& td': { fontSize: '1rem' },
            '& tr:last-child td': { borderBottom: 0 },
        }}
    >
        {/* One column of points explains itself */}
        <TableHead sx={columns.length === 1 ? srOnly : undefined}>
            <TableRow>
                <TableCell sx={{ width: 30 }}>
                    <span style={srOnly}>Rank</span>
                </TableCell>
                <TableCell>Player</TableCell>
                {columns.map((column) => (
                    <TableCell align="right" key={column}>
                        {column}
                    </TableCell>
                ))}
            </TableRow>
        </TableHead>
        <TableBody>
            {leaders.map(({ player, values }, i) => (
                <TableRow key={player.player_id}>
                    <TableCell sx={{ width: 30, color: 'text.secondary' }}>{i + 1}</TableCell>
                    <TableCell>
                        {player.first_name} {player.last_name}
                    </TableCell>
                    {values.map((value, column) => (
                        <TableCell
                            align="right"
                            key={columns[column]}
                            sx={
                                column === 0
                                    ? { fontWeight: 700, whiteSpace: 'nowrap' }
                                    : { width: 72, color: 'text.secondary' }
                            }
                        >
                            {value}
                        </TableCell>
                    ))}
                </TableRow>
            ))}
        </TableBody>
    </Table>
)

/** The top of a division's standings. Shows nothing until someone has points. */
export const DivisionLeaders: React.FC<{ session: Session; division: Division }> = ({
    session,
    division,
}) => {
    const { data: scores } = useScores(session.session_id, division.division_id)
    const { data: players } = useDivisionPlayers(division.division_id)
    // Players who have left the division still have scores
    const leaders = (scores ?? [])
        .flatMap(({ player_id, score }) => {
            const player = players?.find((p) => p.player_id === player_id)

            return player && score > 0
                ? [{ player, values: [`${score} ${score === 1 ? 'pt' : 'pts'}`] }]
                : []
        })
        .slice(0, 4)

    return (
        leaders.length > 0 && (
            <Panel subtitle={`Leaders in ${session.name}`} title={division.name}>
                <LeaderTable columns={['Points']} leaders={leaders} />
            </Panel>
        )
    )
}

export const TopRated: React.FC<{ players: Player[] }> = ({ players }) => (
    <Panel subtitle="Whole league" title="Top Rated">
        <LeaderTable
            columns={['Rating', 'Games']}
            leaders={[...players]
                .sort((a, b) => b.rating - a.rating)
                .slice(0, 5)
                .map((player) => ({ player, values: [player.rating, player.games_played] }))}
        />
    </Panel>
)
