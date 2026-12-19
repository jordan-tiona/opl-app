import { Close as CloseIcon, Send as SendIcon } from '@mui/icons-material'
import {
    Box,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    IconButton,
    TextField,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material'
import { useEffect, useRef, useState } from 'react'

import { useAuth } from '~/lib/auth'
import { useMarkMatchChatRead, useMatchChat, useSendMatchMessage } from '~/lib/react-query'
import { useSnackbar } from '~/lib/snackbar'
import { formatMatchWeek, getMatchWeek } from '~/lib/utils'

const MAX_LENGTH = 1000 // same limit as the API

interface MatchChatDialogProps {
    matchId: number
    onClose: () => void
}

export const MatchChatDialog: React.FC<MatchChatDialogProps> = ({ matchId, onClose }) => {
    const { user } = useAuth()
    const { showSnackbar } = useSnackbar()
    const theme = useTheme()
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'))
    const { data: chat, error } = useMatchChat(matchId)
    const sendMessage = useSendMatchMessage(matchId)
    const { mutate: markRead } = useMarkMatchChatRead(matchId)
    const [draft, setDraft] = useState('')
    const endRef = useRef<HTMLDivElement>(null)

    const opponent = chat?.players.find((p) => p.player_id !== user?.player_id)
    const isPlaying = !!chat?.players.some((p) => p.player_id === user?.player_id)
    const lastMessage = chat?.messages.at(-1)
    const lastMessageId = lastMessage?.message_id
    const lastIsTheirs = isPlaying && lastMessage?.sender_id !== user?.player_id

    useEffect(() => {
        endRef.current?.scrollIntoView({ block: 'end' })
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
    const isUpcoming = !!chat && !chat.is_open && new Date() < getMatchWeek(chat.scheduled_date)[0]

    return (
        <Dialog fullWidth open fullScreen={isMobile} maxWidth="sm" onClose={onClose}>
            <DialogTitle sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                <Box sx={{ flexGrow: 1 }}>
                    {title ?? 'Match Chat'}
                    {chat && (
                        <Typography color="text.secondary" variant="body2">
                            {formatMatchWeek(chat.scheduled_date)}
                        </Typography>
                    )}
                </Box>
                <IconButton aria-label="Close" edge="end" onClick={onClose}>
                    <CloseIcon />
                </IconButton>
            </DialogTitle>
            <DialogContent
                dividers
                sx={{ display: 'flex', flexDirection: 'column', gap: 1, minHeight: 300 }}
            >
                {isPlaying && (
                    <Typography color="text.secondary" sx={{ textAlign: 'center' }} variant="caption">
                        League admins can also read this chat.
                    </Typography>
                )}
                {!chat && !error && <CircularProgress sx={{ m: 'auto' }} />}
                {!chat && error && (
                    <Typography color="error" sx={{ m: 'auto' }}>
                        {error.message}
                    </Typography>
                )}
                {chat?.messages.length === 0 && (
                    <Typography color="text.secondary" sx={{ m: 'auto', textAlign: 'center' }}>
                        {isPlaying && chat.is_open
                            ? `Say hi to ${opponent?.name} and agree on a time and place to play.`
                            : 'No messages.'}
                    </Typography>
                )}
                {chat?.messages.map((message) => {
                    // An admin reading along sees player 1 on the left and player 2 on the right.
                    const rightSide = isPlaying ? user?.player_id : chat.players[1]?.player_id
                    const isRight = message.sender_id === rightSide
                    const sender = chat.players.find((p) => p.player_id === message.sender_id)

                    return (
                        <Box
                            key={message.message_id}
                            sx={{ alignSelf: isRight ? 'flex-end' : 'flex-start', maxWidth: '80%' }}
                        >
                            <Box
                                sx={{
                                    px: 1.5,
                                    py: 1,
                                    borderRadius: 2,
                                    bgcolor: isRight ? 'primary.main' : 'action.selected',
                                    color: isRight ? 'primary.contrastText' : 'text.primary',
                                    whiteSpace: 'pre-wrap',
                                    overflowWrap: 'anywhere',
                                }}
                            >
                                {message.body}
                            </Box>
                            <Typography
                                color="text.secondary"
                                sx={{ display: 'block', textAlign: isRight ? 'right' : 'left' }}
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
                <div ref={endRef} />
            </DialogContent>
            {chat && isPlaying && (
                <DialogActions sx={{ p: 2 }}>
                    {chat.is_open ? (
                        <>
                            <TextField
                                fullWidth
                                multiline
                                label="Message"
                                maxRows={4}
                                size="small"
                                slotProps={{ htmlInput: { maxLength: MAX_LENGTH } }}
                                value={draft}
                                onChange={(e) => setDraft(e.target.value)}
                                onKeyDown={(e) => {
                                    // Phones keep Enter for new lines, as there is no Shift+Enter.
                                    if (e.key === 'Enter' && !e.shiftKey && !isMobile && !e.nativeEvent.isComposing) {
                                        e.preventDefault()
                                        handleSend()
                                    }
                                }}
                            />
                            <IconButton
                                aria-label="Send"
                                color="inherit"
                                disabled={!draft.trim() || sendMessage.isPending}
                                onClick={handleSend}
                            >
                                <SendIcon />
                            </IconButton>
                        </>
                    ) : (
                        <Typography color="text.secondary" sx={{ flexGrow: 1 }} variant="body2">
                            {isUpcoming
                                ? 'This chat opens the week before your match.'
                                : 'This chat closed at the end of the match week.'}
                        </Typography>
                    )}
                </DialogActions>
            )}
        </Dialog>
    )
}
