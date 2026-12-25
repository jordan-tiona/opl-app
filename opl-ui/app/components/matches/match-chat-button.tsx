import { Button } from '@mui/material'
import { useState } from 'react'

import { ChatIcon } from '~/components/icons'
import { MatchChatDialog } from '~/components/messages'

/** Lets an admin read the players' chat from the match details. */
export const MatchChatButton: React.FC<{ matchId: number }> = ({ matchId }) => {
    const [open, setOpen] = useState(false)

    return (
        <>
            <Button color="inherit" startIcon={<ChatIcon />} sx={{ alignSelf: 'flex-start', minHeight: 44 }} onClick={() => setOpen(true)}>
                View Chat
            </Button>
            {open && <MatchChatDialog matchId={matchId} onClose={() => setOpen(false)} />}
        </>
    )
}
