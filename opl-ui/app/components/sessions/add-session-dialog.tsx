import { Button } from '@mui/material'
import { useState } from 'react'

import { SheetDialog } from '~/components/common'
import { isValidDues, useSnackbar } from '~/lib'
import { useCreateSession, useDivisions } from '~/lib/react-query'

import { SessionFields, type SessionValues } from './session-fields'

/** Render it only while it's open. */
export const AddSessionDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
    const createSession = useCreateSession()
    const { data: divisions } = useDivisions()
    const { showSnackbar } = useSnackbar()
    const [edits, setEdits] = useState<Partial<SessionValues>>({})
    const values: SessionValues = {
        name: '',
        match_time: null,
        dues: 10,
        // Every division is in until you choose otherwise
        division_ids: divisions?.map((d) => d.division_id) ?? [],
        ...edits,
    }

    const handleSubmit = async () => {
        try {
            await createSession.mutateAsync({ ...values, dues: Number(values.dues), active: true })
            showSnackbar('Session created', 'success')
            onClose()
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to create session', 'error')
        }
    }

    return (
        <SheetDialog title="New Session" onClose={onClose}>
            <SessionFields
                values={values}
                onChange={(changes) => setEdits((prev) => ({ ...prev, ...changes }))}
            />
            <Button
                disabled={createSession.isPending || !values.name || !isValidDues(values.dues)}
                size="large"
                variant="contained"
                onClick={handleSubmit}
            >
                {createSession.isPending ? 'Creating...' : 'Create Session'}
            </Button>
            <Button onClick={onClose}>Cancel</Button>
        </SheetDialog>
    )
}
