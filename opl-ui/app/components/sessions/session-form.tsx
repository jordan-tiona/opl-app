import {
    Button,
    Checkbox,
    FormControlLabel,
    FormHelperText,
    Stack,
    Switch,
} from '@mui/material'
import { useState } from 'react'

import { SaveIcon } from '~/components/icons'
import { hasEdits, isValidDues, type Session, useSnackbar } from '~/lib'
import { useUpdateSession } from '~/lib/react-query'

import { SessionFields, type SessionValues } from './session-fields'

export type SessionEdits = Partial<SessionValues & Pick<Session, 'active'>>

/** A session's settings. The page holds the edits, so they're kept when it changes tabs. */
export const SessionForm: React.FC<{
    session: Session
    edits: SessionEdits
    onEdit: (edits: SessionEdits) => void
    /** Called with the edits that were saved */
    onSaved: (edits: SessionEdits) => void
}> = ({ session, edits, onEdit, onSaved }) => {
    const updateSession = useUpdateSession()
    const { showSnackbar } = useSnackbar()
    const [updateMatches, setUpdateMatches] = useState(false)
    const values = { ...session, ...edits }
    const timeChanged = values.match_time !== session.match_time

    const handleSave = async () => {
        try {
            await updateSession.mutateAsync({
                id: session.session_id,
                data: {
                    name: values.name,
                    match_time: values.match_time,
                    dues: Number(values.dues),
                    active: values.active,
                    division_ids: values.division_ids,
                    update_existing_matches: timeChanged && updateMatches,
                },
            })
            setUpdateMatches(false)
            onSaved(edits)
            showSnackbar('Session updated', 'success')
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to update session', 'error')
        }
    }

    return (
        <Stack spacing={2}>
            <SessionFields
                divisionsHelperText="Removing a division deletes its scheduled matches in this session."
                values={values}
                onChange={onEdit}
            />
            {timeChanged && (
                <div>
                    <FormControlLabel
                        control={
                            <Checkbox
                                checked={updateMatches}
                                onChange={(_, checked) => setUpdateMatches(checked)}
                            />
                        }
                        label="Also change the matches that are already scheduled"
                    />
                </div>
            )}
            <div>
                <FormControlLabel
                    control={
                        <Switch
                            checked={values.active}
                            onChange={(_, active) => onEdit({ active })}
                        />
                    }
                    label="Active"
                />
                <FormHelperText sx={{ mt: 0 }}>
                    Turn this off when the session is over. It moves to Past Sessions, and its final
                    standings are kept.
                </FormHelperText>
            </div>
            <Button
                disabled={
                    !hasEdits(session, edits) ||
                    !values.name ||
                    !isValidDues(values.dues) ||
                    updateSession.isPending
                }
                startIcon={<SaveIcon />}
                sx={{ alignSelf: 'flex-start', minHeight: 48 }}
                variant="contained"
                onClick={handleSave}
            >
                {updateSession.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
        </Stack>
    )
}
