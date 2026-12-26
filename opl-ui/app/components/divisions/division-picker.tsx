import { Checkbox, Chip, TextField } from '@mui/material'

import { CloseIcon } from '~/components/icons'
import { describeSchedule, type Division } from '~/lib'
import { useDivisionPlayers } from '~/lib/react-query'

import { Chips, DivisionLine, DivisionOption, OptionName, OptionText } from './division-picker.styles'

// Division ids start at 1
const ALL = 0
/** More than this would fill the window */
const MAX_CHIPS = 4

interface PlanProps {
    division: Division
    weeks: number
    isUnderway: boolean
    /** Players who are out of the session, so they aren't scheduled */
    forfeited: Set<number>
}

/** e.g. " (10 players): 11 matches each, starting with new opponents". What the chosen length gives
 * a division's players. */
const DivisionPlan: React.FC<PlanProps> = ({ division, weeks, isUnderway, forfeited }) => {
    const { data } = useDivisionPlayers(division.division_id)
    const players = data?.filter((p) => !forfeited.has(p.player_id))

    return (
        players &&
        ` (${players.length} players): ${describeSchedule(players.length, weeks, isUnderway)}`
    )
}

/** Something that's chosen, with an X to remove it. It isn't a tab stop, because the list does the
 * same with a keyboard. */
const ChosenChip: React.FC<{ label: string; disabled?: boolean; onRemove: () => void }> = ({
    label,
    disabled,
    onRemove,
}) => (
    <Chip
        deleteIcon={
            <CloseIcon
                data-testid={`Remove ${label}`}
                // Or the field opens its list
                onMouseDown={(e) => e.stopPropagation()}
            />
        }
        disabled={disabled}
        label={label}
        tabIndex={-1}
        onDelete={onRemove}
    />
)

interface DivisionPickerProps extends Omit<PlanProps, 'division'> {
    divisions: Division[]
    /** The ids of the divisions to schedule */
    chosen: number[]
    disabled?: boolean
    onChange: (divisionIds: number[]) => void
}

/** Which of the session's divisions get the new schedule. With only one, it's just its plan. */
export const DivisionPicker: React.FC<DivisionPickerProps> = ({
    divisions,
    chosen,
    disabled,
    onChange,
    ...plan
}) => {
    if (divisions.length <= 1) {
        return divisions.map((d) => (
            <DivisionLine key={d.division_id}>
                <strong>{d.name}</strong>
                <DivisionPlan division={d} {...plan} />
            </DivisionLine>
        ))
    }

    const ids = divisions.map((d) => d.division_id)
    const picked = divisions.filter((d) => chosen.includes(d.division_id))
    const isAll = picked.length === divisions.length

    const handleChange = (value: number[]) => {
        // Ticking or unticking "All Divisions" itself, not one of the others
        if (value.includes(ALL) !== isAll) {
            onChange(isAll ? [] : ids)
        } else {
            onChange(ids.filter((id) => value.includes(id)))
        }
    }

    const describe = () => {
        if (picked.length === 0) {
            return 'Choose at least one division.'
        }

        return picked.length === 1 ? (
            <>
                {picked[0].name}
                <DivisionPlan division={picked[0]} {...plan} />
            </>
        ) : (
            'Open the list to see how many matches each one gets.'
        )
    }

    return (
        <TextField
            fullWidth
            select
            disabled={disabled}
            error={picked.length === 0}
            helperText={describe()}
            label="Divisions"
            slotProps={{
                select: {
                    multiple: true,
                    renderValue: () => (
                        <Chips>
                            {isAll ? (
                                <ChosenChip
                                    disabled={disabled}
                                    label="All divisions"
                                    onRemove={() => onChange([])}
                                />
                            ) : (
                                picked
                                    .slice(0, MAX_CHIPS)
                                    .map((d) => (
                                        <ChosenChip
                                            disabled={disabled}
                                            key={d.division_id}
                                            label={d.name}
                                            onRemove={() =>
                                                onChange(chosen.filter((id) => id !== d.division_id))
                                            }
                                        />
                                    ))
                            )}
                            {!isAll && picked.length > MAX_CHIPS && (
                                <span>+{picked.length - MAX_CHIPS} more</span>
                            )}
                        </Chips>
                    ),
                    // As wide as the field, which is its minimum, so long lines wrap
                    MenuProps: { slotProps: { paper: { sx: { width: 0 } } } },
                },
            }}
            value={isAll ? [ALL, ...ids] : chosen}
            onChange={(e) => handleChange(e.target.value as unknown as number[])}
        >
            <DivisionOption value={ALL}>
                <Checkbox
                    disableRipple
                    checked={isAll}
                    indeterminate={picked.length > 0 && !isAll}
                    slotProps={{ input: { 'aria-hidden': true, tabIndex: -1 } }}
                />
                <OptionName>All Divisions</OptionName>
            </DivisionOption>
            {divisions.map((d) => (
                <DivisionOption key={d.division_id} value={d.division_id}>
                    <Checkbox
                        disableRipple
                        checked={chosen.includes(d.division_id)}
                        slotProps={{ input: { 'aria-hidden': true, tabIndex: -1 } }}
                    />
                    <OptionText>
                        <OptionName>{d.name}</OptionName>
                        <DivisionPlan division={d} {...plan} />
                    </OptionText>
                </DivisionOption>
            ))}
        </TextField>
    )
}
