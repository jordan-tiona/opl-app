import {
    Box,
    CircularProgress,
    IconButton,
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
        <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1,
                    flexShrink: 0,
                    minHeight: 76,
                    pl: start ? 1 : { xs: 2, md: 3 },
                    pr: end ? 1 : { xs: 2, md: 3 },
                    py: 1.25,
                    pt: 'max(10px, env(safe-area-inset-top))',
                    borderBottom: 1,
                    borderColor: 'divider',
                }}
            >
                {start}
                <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                    <Typography
                        component="h2"
                        id={titleId}
                        sx={{ lineHeight: 1.1, overflowWrap: 'anywhere' }}
                        variant="h5"
                    >
                        {title ?? 'Match Chat'}
                    </Typography>
                    {chat && (
                        <Typography color="text.secondary" variant="body2">
                            Week of {formatWeekRange(chat.scheduled_date)}
                        </Typography>
                    )}
                </Box>
                {isPlaying && match && (
                    <Box sx={{ textAlign: 'right', lineHeight: 1 }}>
                        <Typography aria-hidden color="text.secondary" variant="body2">
                            Weight
                        </Typography>
                        <WeightPair weights={getWeights(match, user!.player_id!)} />
                    </Box>
                )}
                {end}
            </Box>
            {/* Not in the messages, which open scrolled to the newest one */}
            {isPlaying && (
                <Typography
                    align="center"
                    color="text.secondary"
                    sx={{ flexShrink: 0, px: 2, py: 1, bgcolor: 'background.raised' }}
                    variant="body2"
                >
                    League admins can also read this chat.
                </Typography>
            )}
            <Box
                aria-label={title ? `Messages with ${title}` : 'Messages'}
                ref={logRef}
                role="log"
                sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    flexGrow: 1,
                    gap: 1.5,
                    minHeight: 0,
                    px: { xs: 2, md: 3 },
                    py: 2,
                    overflowY: 'auto',
                }}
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
                    const isRight = message.sender_id === rightSide
                    const sender = chat.players.find((p) => p.player_id === message.sender_id)

                    return (
                        <Box
                            key={message.message_id}
                            sx={{
                                alignSelf: isRight ? 'flex-end' : 'flex-start',
                                maxWidth: { xs: '80%', md: 'min(75%, 560px)' },
                            }}
                        >
                            <Box
                                sx={{
                                    px: 1.75,
                                    py: 1.25,
                                    borderRadius: isRight
                                        ? '18px 18px 5px 18px'
                                        : '18px 18px 18px 5px',
                                    bgcolor: isRight ? 'primary.main' : 'background.raised',
                                    color: isRight ? 'primary.contrastText' : 'text.primary',
                                    fontWeight: isRight ? 500 : undefined,
                                    lineHeight: 1.4,
                                    whiteSpace: 'pre-wrap',
                                    overflowWrap: 'anywhere',
                                }}
                            >
                                <MessageText text={message.body} />
                            </Box>
                            <Typography
                                color="text.secondary"
                                sx={{
                                    display: 'block',
                                    mt: 0.5,
                                    mx: 0.5,
                                    textAlign: isRight ? 'right' : 'left',
                                }}
                                variant="caption"
                            >
                                {!isPlaying && `${sender?.name}, `}
                                {new Date(message.created_at).toLocaleString('en-US', {
                                    weekday: 'short',
                                    month: 'short',
                                    day: 'numeric',
                                    hour: 'numeric',
                                    minute: '2-digit',
                                })}
                            </Typography>
                        </Box>
                    )
                })}
            </Box>
            {chat && isPlaying && (
                <Box
                    sx={{
                        display: 'flex',
                        alignItems: 'flex-end',
                        gap: 1,
                        flexShrink: 0,
                        px: { xs: 1.75, md: 3 },
                        pt: 1.5,
                        pb: 'max(12px, env(safe-area-inset-bottom))',
                        borderTop: 1,
                        borderColor: 'divider',
                    }}
                >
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
                            <IconButton
                                aria-label="Send"
                                disabled={!draft.trim() || sendMessage.isPending}
                                sx={{
                                    width: 56,
                                    height: 56,
                                    flexShrink: 0,
                                    borderRadius: 3,
                                    bgcolor: 'primary.main',
                                    color: 'primary.contrastText',
                                    '&:hover': { bgcolor: 'primary.dark' },
                                    '&.Mui-disabled': { bgcolor: 'background.raised' },
                                }}
                                onClick={handleSend}
                            >
                                <SendIcon />
                            </IconButton>
                        </>
                    ) : (
                        <Typography align="center" color="text.secondary" sx={{ flexGrow: 1, py: 1 }}>
                            {isUpcoming
                                ? 'This chat opens the week before your match.'
                                : 'This chat closed at the end of the match week.'}
                        </Typography>
                    )}
                </Box>
            )}
        </Box>
    )
}
