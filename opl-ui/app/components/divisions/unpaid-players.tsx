import { Button, Checkbox, FormControlLabel, Typography } from '@mui/material'

import type { SchedulePreview } from '~/lib'

import { Heading, Names, Unpaid } from './unpaid-players.styles'

/** New players whose buy-in isn't confirmed, to schedule anyway or leave out. */
export const UnpaidPlayers: React.FC<{
    players: SchedulePreview['unpaid']
    leftOut: number[]
    disabled: boolean
    onChange: (leftOut: number[]) => void
}> = ({ players, leftOut, disabled, onChange }) => {
    const allOut = players.every((p) => leftOut.includes(p.player_id))

    return (
        <Unpaid disabled={disabled}>
            <Heading>
                {players.length} {players.length === 1 ? "player hasn't" : "players haven't"} paid to
                join
            </Heading>
            <Typography color="text.secondary" variant="body2">
                Uncheck anyone you want to leave out of the schedule.
            </Typography>
            <Names>
                {players.map(({ player_id, name, status }) => (
                    <FormControlLabel
                        control={
                            <Checkbox
                                checked={!leftOut.includes(player_id)}
                                onChange={(_, checked) =>
                                    onChange(
                                        checked
                                            ? leftOut.filter((id) => id !== player_id)
                                            : [...leftOut, player_id],
                                    )
                                }
                            />
                        }
                        disabled={disabled}
                        key={player_id}
                        label={status === 'player_pending' ? `${name} (sent, not confirmed)` : name}
                    />
                ))}
            </Names>
            {players.length > 1 && (
                <Button
                    disabled={disabled}
                    size="small"
                    onClick={() => onChange(allOut ? [] : players.map((p) => p.player_id))}
                >
                    {allOut ? 'Schedule All' : 'Leave All Out'}
                </Button>
            )}
        </Unpaid>
    )
}
