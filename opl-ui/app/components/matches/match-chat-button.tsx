import { Chat as ChatIcon } from '@mui/icons-material'
import { Box, Button } from '@mui/material'
import { useState } from 'react'

import { MatchChatDialog } from '~/components/messages'

/** Lets an admin read the players' chat from the match details. */
export const MatchChatButton: React.FC<{ matchId: number }> = ({ matchId }) => {
    const [open, setOpen] = useState(false)

    return (
        <Box sx={{ mt: 2 }}>
            <Button color="inherit" size="small" startIcon={<ChatIcon />} onClick={() => setOpen(true)}>
                View Chat
            </Button>
            {open && <MatchChatDialog matchId={matchId} onClose={() => setOpen(false)} />}
        </Box>
    )
}
