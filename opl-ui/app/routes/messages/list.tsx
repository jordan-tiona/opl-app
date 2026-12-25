import { Box, Button, Stack, Typography, useMediaQuery, useTheme } from '@mui/material'
import { useState } from 'react'
import { useSearchParams } from 'react-router'

import { PageHeader } from '~/components/common'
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

import { ChatPane, ListPane, NoChat, SplitView } from './list.styles'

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
            <PageHeader>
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
            </PageHeader>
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
        <SplitView hasBanner={DEMO_MODE}>
            <ListPane>
                {list}
            </ListPane>
            <ChatPane aria-label="Chat">
                {chatId ? (
                    <MatchChat key={chatId} matchId={chatId} />
                ) : (
                    <NoChat>
                        <Typography color="text.secondary">Pick a chat to read it.</Typography>
                    </NoChat>
                )}
            </ChatPane>
        </SplitView>
    )
}

export default MessageCenter
