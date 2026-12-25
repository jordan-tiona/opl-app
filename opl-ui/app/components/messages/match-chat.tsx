import {
    CircularProgress,
    TextField,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material'
import { useEffect, useRef, useState } from 'react'

import { WeightPair } from '~/components/common'
import { SendIcon } from '~/components/icons'
import { formatWeekRange, getMatchWeek, getWeights, useAuth, useSnackbar } from '~/lib'
import {
    useMarkMatchChatRead,
    useMatch,
    useMatchChat,
    useSendMatchMessage,
} from '~/lib/react-query'

import {
    Chat,
    ChatHeader,
    ChatName,
    ChatTitle,
    ChatWeight,
    ClosedNote,
    Composer,
    Message,
    MessageBubble,
    MessageLog,
    MessageTime,
    PrivacyNote,
    SendButton,
} from './match-chat.styles'
import { MessageText } from './message-text'

const MAX_LENGTH = 1000 // same limit as the API

interface MatchChatProps {
    matchId: number
    /** For whatever the chat is in, to be named after it */
    titleId?: string
    /** Before the name, like a Back button */
    start?: React.ReactNode
    /** At the end of the title, like a Close button */
    end?: React.ReactNode
}

/** The chat for one match, as tall as what it's in. */
export const MatchChat: React.FC<MatchChatProps> = ({ matchId, titleId, start, end }) => {
    const { user } = useAuth()
    const { showSnackbar } = useSnackbar()
    const theme = useTheme()
    const isMobile = useMediaQuery(theme.breakpoints.down('md'))
    const { data: chat, error } = useMatchChat(matchId)
    const { data: match } = useMatch(matchId)
    const sendMessage = useSendMatchMessage(matchId)
    const { mutate: markRead } = useMarkMatchChatRead(matchId)
    const [draft, setDraft] = useState('')
    const logRef = useRef<HTMLDivElement>(null)

    const opponent = chat?.players.find((p) => p.player_id !== user?.player_id)
    const isPlaying = !!chat?.players.some((p) => p.player_id === user?.player_id)
    const lastMessage = chat?.messages.at(-1)
    const lastMessageId = lastMessage?.message_id
    const lastIsTheirs = isPlaying && lastMessage?.sender_id !== user?.player_id

    useEffect(() => {
        const log = logRef.current

        log?.scrollTo?.({ top: log.scrollHeight })
    }, [lastMessageId])

    useEffect(() => {
        if (lastMessageId && lastIsTheirs) {
            markRead(lastMessageId)
        }
    }, [lastMessageId, lastIsTheirs, markRead])

    const handleSend = async () => {
        const body = draft.trim()

        if (!body || sendMessage.isPending) {
            return
        }

        try {
            await sendMessage.mutateAsync(body)
            setDraft('')
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to send message', 'error')
        }
    }

    const title = isPlaying ? opponent?.name : chat?.players.map((p) => p.name).join(' & ')
    const isUpcoming =
        !!chat && !chat.is_open && new Date() < getMatchWeek(chat.scheduled_date)[0]

    return (
        <Chat>
            <ChatHeader hasEnd={!!end} hasStart={!!start}>
                {start}
                <ChatTitle>
                    <ChatName id={titleId}>{title ?? 'Match Chat'}</ChatName>
                    {chat && (
                        <Typography color="text.secondary" variant="body2">
                            Week of {formatWeekRange(chat.scheduled_date)}
                        </Typography>
                    )}
                </ChatTitle>
                {isPlaying && match && (
                    <ChatWeight>
                        <Typography aria-hidden color="text.secondary" variant="body2">
                            Weight
                        </Typography>
                        <WeightPair weights={getWeights(match, user!.player_id!)} />
                    </ChatWeight>
                )}
                {end}
            </ChatHeader>
            {/* Not in the messages, which open scrolled to the newest one */}
            {isPlaying && (
                <PrivacyNote>League admins can also read this chat.</PrivacyNote>
            )}
            <MessageLog
                aria-label={title ? `Messages with ${title}` : 'Messages'}
                ref={logRef}
                role="log"
                // To scroll it with the keyboard
                tabIndex={0}
            >
                {!chat && !error && <CircularProgress sx={{ m: 'auto' }} />}
                {!chat && error && (
                    <Typography color="error" sx={{ m: 'auto' }}>
                        {error.message}
                    </Typography>
                )}
                {chat?.messages.length === 0 && (
                    <Typography align="center" color="text.secondary" sx={{ m: 'auto' }}>
                        {isPlaying && chat.is_open
                            ? `Say hi to ${opponent?.name} and agree on a time and place to play.`
                            : 'No messages.'}
                    </Typography>
                )}
                {chat?.messages.map((message) => {
                    // An admin reading along sees player 1 on the left and player 2 on the right
                    const rightSide = isPlaying ? user?.player_id : chat.players[1]?.player_id
                    const side = message.sender_id === rightSide ? 'right' : 'left'
                    const sender = chat.players.find((p) => p.player_id === message.sender_id)

                    return (
                        <Message key={message.message_id} side={side}>
                            <MessageBubble side={side}>
                                <MessageText text={message.body} />
                            </MessageBubble>
                            <MessageTime>
                                {!isPlaying && `${sender?.name}, `}
                                {new Date(message.created_at).toLocaleString('en-US', {
                                    weekday: 'short',
                                    month: 'short',
                                    day: 'numeric',
                                    hour: 'numeric',
                                    minute: '2-digit',
                                })}
                            </MessageTime>
                        </Message>
                    )
                })}
            </MessageLog>
            {chat && isPlaying && (
                <Composer>
                    {chat.is_open ? (
                        <>
                            <TextField
                                fullWidth
                                multiline
                                maxRows={4}
                                placeholder={`Message ${opponent?.name.split(' ')[0]}`}
                                slotProps={{
                                    htmlInput: { 'aria-label': 'Message', maxLength: MAX_LENGTH },
                                }}
                                value={draft}
                                onChange={(e) => setDraft(e.target.value)}
                                onKeyDown={(e) => {
                                    // Phones keep Enter for new lines, as there is no Shift+Enter
                                    if (
                                        e.key === 'Enter' &&
                                        !e.shiftKey &&
                                        !isMobile &&
                                        !e.nativeEvent.isComposing
                                    ) {
                                        e.preventDefault()
                                        handleSend()
                                    }
                                }}
                            />
                            <SendButton
                                aria-label="Send"
                                disabled={!draft.trim() || sendMessage.isPending}
                                onClick={handleSend}
                            >
                                <SendIcon />
                            </SendButton>
                        </>
                    ) : (
                        <ClosedNote>
                            {isUpcoming
                                ? 'This chat opens the week before your match.'
                                : 'This chat closed at the end of the match week.'}
                        </ClosedNote>
                    )}
                </Composer>
            )}
        </Chat>
    )
}
