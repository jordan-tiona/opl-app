import { Box, Button, Stack, Typography, useMediaQuery, useTheme } from '@mui/material'
import { useState } from 'react'
import { useSearchParams } from 'react-router'

import { AddIcon } from '~/components/icons'
import {
    Announcements,
    ComposeDialog,
    Inbox,
    InboxHeading,
    MatchChat,
    MatchChatDialog,
} from '~/components/messages'
import { DEMO_MODE, useAuth } from '~/lib'

/** A player's match chats and the league's announcements, or for an admin just those. */
export const MessageCenter: React.FC = () => {
    const { user } = useAuth()
    const theme = useTheme()
    const isDesktop = useMediaQuery(theme.breakpoints.up('md'))
    const [composing, setComposing] = useState(false)
    // In the URL so that emails can link to a chat
    const [searchParams, setSearchParams] = useSearchParams()
    const chatId = Number(searchParams.get('match')) || null
    const playerId = user?.player_id
    // An admin who doesn't play has no chats to list next to one
    const isSplit = isDesktop && !!playerId

    const list = (
        <Stack spacing={2.75}>
            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 2,
                }}
            >
                <Typography component="h1" variant="h4">
                    Messages
                </Typography>
                {user?.is_admin && (
                    <Button
                        startIcon={<AddIcon />}
                        sx={{ minHeight: 44 }}
                        variant="contained"
                        onClick={() => setComposing(true)}
                    >
                        Compose
                    </Button>
                )}
            </Box>
            {playerId && (
                <Inbox
                    currentId={isSplit ? chatId : null}
                    playerId={playerId}
                    // On a phone, going back closes the chat
                    onOpen={(id) => setSearchParams({ match: String(id) }, { replace: isSplit })}
                />
            )}
            <section>
                <InboxHeading>Announcements</InboxHeading>
                <Announcements />
            </section>
            {composing && <ComposeDialog onClose={() => setComposing(false)} />}
        </Stack>
    )

    if (!isSplit) {
        return (
            <Box sx={{ maxWidth: 760 }}>
                {list}
                {chatId && (
                    <MatchChatDialog
                        key={chatId}
                        matchId={chatId}
                        onClose={() => setSearchParams({}, { replace: true })}
                    />
                )}
            </Box>
        )
    }

    return (
        <Box
            sx={{
                display: 'grid',
                gridTemplateColumns: 'minmax(300px, 400px) minmax(0, 1fr)',
                // The whole page next to the sidebar, below the demo's banner
                height: DEMO_MODE ? 'calc(100dvh - 50px)' : '100dvh',
                m: -3,
            }}
        >
            <Box sx={{ px: 2, py: 3, overflowY: 'auto', borderRight: 1, borderColor: 'divider' }}>
                {list}
            </Box>
            <Box aria-label="Chat" component="section" sx={{ minWidth: 0, minHeight: 0 }}>
                {chatId ? (
                    <MatchChat key={chatId} matchId={chatId} />
                ) : (
                    <Box sx={{ display: 'grid', placeItems: 'center', height: '100%', p: 3 }}>
                        <Typography color="text.secondary">Pick a chat to read it.</Typography>
                    </Box>
                )}
            </Box>
        </Box>
    )
}

export default MessageCenter
