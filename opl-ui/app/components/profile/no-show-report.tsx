import { Button, TextField, Typography } from '@mui/material'
import { useState } from 'react'

import { SheetDialog } from '~/components/common'
import { isChatOpen, type Match, useSnackbar } from '~/lib'
import { useMyNoShows, useReportNoShow } from '~/lib/react-query'

import { MatchStatus } from './match-status'

/** Lets a player tell the admin that their opponent didn't answer or show up. */
export const NoShowReport: React.FC<{
    match: Match
    /** Their first name */
    opponent: string
}> = ({ match, opponent }) => {
    const { data: reported } = useMyNoShows()
    const report = useReportNoShow()
    const { showSnackbar } = useSnackbar()
    const [open, setOpen] = useState(false)
    const [note, setNote] = useState('')

    if (!reported) {
        return null
    }

    if (reported.includes(match.match_id)) {
        return (
            <MatchStatus
                status={{
                    text: `You told the admin that ${opponent} didn't answer or show up. You'll get a message once they decide.`,
                    tone: 'info',
                }}
            />
        )
    }

    const handleSend = async () => {
        try {
            await report.mutateAsync({ matchId: match.match_id, note })
            setOpen(false)
            showSnackbar('Sent to the admin', 'success')
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to send your report', 'error')
        }
    }

    return (
        <>
            <Button color="inherit" sx={{ minHeight: 44 }} onClick={() => setOpen(true)}>
                Report a No-Show
            </Button>
            {open && (
                <SheetDialog
                    maxWidth="sm"
                    title={`${opponent} Didn't Show?`}
                    onClose={() => setOpen(false)}
                >
                    <Typography>
                        Tell the admin if {opponent} didn't answer or didn't show up. They'll read
                        your chat: if it shows you tried, you'll get a bye and {opponent} will get a
                        strike.
                    </Typography>
                    <Typography>
                        {isChatOpen(match)
                            ? 'If you agreed on a time by text, post it in the chat first.'
                            : 'If you agreed on a time by text, say so below.'}
                    </Typography>
                    <TextField
                        multiline
                        label="What happened? (Optional)"
                        minRows={3}
                        slotProps={{ htmlInput: { maxLength: 500 } }}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                    />
                    <Button
                        disabled={report.isPending}
                        size="large"
                        variant="contained"
                        onClick={handleSend}
                    >
                        {report.isPending ? 'Sending...' : 'Send to Admin'}
                    </Button>
                    <Button size="large" variant="outlined" onClick={() => setOpen(false)}>
                        Cancel
                    </Button>
                </SheetDialog>
            )}
        </>
    )
}
