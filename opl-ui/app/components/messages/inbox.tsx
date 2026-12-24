import { Box, ButtonBase, Chip, Typography } from '@mui/material'

import { formatWeekRange, getWeekNumber, groupChats, type InboxChat } from '~/lib'
import { useAllPlayers, useMatchChats, useMatches, useSessions } from '~/lib/react-query'

/** Named above each group in the inbox. */
export const InboxHeading: React.FC<{ children: string }> = ({ children }) => (
    <Typography
        color="text.secondary"
        component="h2"
        fontWeight={700}
        sx={{ mb: 1.25, letterSpacing: '0.09em', textTransform: 'uppercase' }}
        variant="body2"
    >
        {children}
    </Typography>
)

interface ChatRowProps {
    name: string
    /** "Week 6, Dec 21 – Dec 27" */
    when: string
    chat: InboxChat
    isOpen: boolean
    isCurrent: boolean
    onClick: () => void
}

const ChatRow: React.FC<ChatRowProps> = ({ name, when, chat, isOpen, isCurrent, onClick }) => (
    <Box component="li">
        <ButtonBase
            aria-current={isCurrent || undefined}
            sx={{
                position: 'relative',
                display: 'block',
                width: '100%',
                minHeight: 76,
                py: 1.5,
                pl: 2.5,
                pr: 1.75,
                border: 1,
                borderColor: isCurrent ? 'text.secondary' : 'divider',
                borderRadius: 4,
                bgcolor: isCurrent ? 'background.raised' : 'background.paper',
                textAlign: 'left',
                '&:hover': { bgcolor: 'background.raised' },
                '&::before': {
                    content: '""',
                    position: 'absolute',
                    left: 0,
                    top: 12,
                    bottom: 12,
                    width: 5,
                    borderRadius: '0 4px 4px 0',
                    bgcolor: isOpen ? 'info.main' : 'divider',
                },
            }}
            onClick={onClick}
        >
            <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Typography
                    noWrap
                    component="span"
                    fontWeight={chat.unread > 0 ? 700 : 600}
                    sx={{ flexGrow: 1, fontSize: '1.15rem' }}
                >
                    {name}
                </Typography>
                {chat.unread > 0 && (
                    <Chip
                        color="error"
                        label={`${chat.unread} new`}
                        size="small"
                        sx={{ cursor: 'inherit' }}
                    />
                )}
            </Box>
            <Typography
                color="text.secondary"
                component="span"
                sx={{ display: 'block' }}
                variant="body2"
            >
                {when}
            </Typography>
            <Typography
                noWrap
                color={chat.unread > 0 ? 'text.primary' : 'text.secondary'}
                component="span"
                sx={{ display: 'block' }}
            >
                {chat.lastMessage ?? 'Say hi and pick a time to play'}
            </Typography>
        </ButtonBase>
    </Box>
)

/** A player's match chats: the ones they can write in, then the closed ones. */
export const Inbox: React.FC<{
    playerId: number
    /** The chat that's open next to it */
    currentId: number | null
    onOpen: (matchId: number) => void
}> = ({ playerId, currentId, onOpen }) => {
    const { data: chats } = useMatchChats()
    const { data: matches } = useMatches({ player_id: playerId })
    const { data: players } = useAllPlayers()
    const { data: sessions } = useSessions({ include_deleted: true })

    if (!chats || !matches || !players) {
        return null
    }

    const { open, past } = groupChats(chats, matches)
    const nameOf = ({ matchId, match }: InboxChat) => {
        const written = chats.find((c) => c.match_id === matchId)?.opponent_name
        const id = match?.player1_id === playerId ? match.player2_id : match?.player1_id
        const player = players.find((p) => p.player_id === id)

        return written ?? (player ? `${player.first_name} ${player.last_name}` : 'Your opponent')
    }
    const whenOf = ({ match, scheduledDate }: InboxChat) => {
        const week = getWeekNumber(
            scheduledDate,
            sessions?.find((s) => s.session_id === match?.session_id),
        )

        return `${week ? `Week ${week}, ` : ''}${formatWeekRange(scheduledDate)}`
    }

    if (open.length === 0 && past.length === 0) {
        return (
            <section>
                <InboxHeading>Match Chats</InboxHeading>
                <Typography color="text.secondary">
                    No match chats yet. They open the week before each match.
                </Typography>
            </section>
        )
    }

    return (
        <>
            {[
                { title: 'Open Chats', rows: open },
                { title: 'Past Chats', rows: past },
            ].map(
                ({ title, rows }) =>
                    rows.length > 0 && (
                        <section key={title}>
                            <InboxHeading>{title}</InboxHeading>
                            <Box
                                component="ul"
                                sx={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 1,
                                    m: 0,
                                    p: 0,
                                    listStyle: 'none',
                                }}
                            >
                                {rows.map((chat) => (
                                    <ChatRow
                                        chat={chat}
                                        isCurrent={chat.matchId === currentId}
                                        isOpen={rows === open}
                                        key={chat.matchId}
                                        name={nameOf(chat)}
                                        when={whenOf(chat)}
                                        onClick={() => onOpen(chat.matchId)}
                                    />
                                ))}
                            </Box>
                        </section>
                    ),
            )}
        </>
    )
}
