import { Chip, Typography } from '@mui/material'

import { CardList } from '~/components/common'
import { formatWeekRange, getWeekNumber, groupChats, type InboxChat } from '~/lib'
import { useAllPlayers, useMatchChats, useMatches, useSessions } from '~/lib/react-query'

import { ChatButton, ChatName, ChatTop, ChatWeek, InboxHeading, LastMessage } from './inbox.styles'

export { InboxHeading }

interface ChatRowProps {
    name: string
    /** "Week 6, Dec 21 – Dec 27" */
    when: string
    chat: InboxChat
    /** Whether they can still write in it. A closed one is greyed out. */
    isOpen: boolean
    isCurrent: boolean
    onClick: () => void
}

const ChatRow: React.FC<ChatRowProps> = ({ name, when, chat, isOpen, isCurrent, onClick }) => (
    <li>
        <ChatButton
            aria-current={isCurrent || undefined}
            closed={!isOpen}
            onClick={onClick}
        >
            <ChatTop>
                <ChatName closed={!isOpen} unread={chat.unread > 0}>
                    {name}
                </ChatName>
                {chat.unread > 0 && (
                    <Chip
                        color="error"
                        label={`${chat.unread} new`}
                        size="small"
                        sx={{ cursor: 'inherit' }}
                    />
                )}
            </ChatTop>
            <ChatWeek>
                {when}
                {!isOpen && ' · Closed'}
            </ChatWeek>
            <LastMessage unread={chat.unread > 0}>
                {chat.lastMessage ??
                    (chat.match?.score_status
                        ? 'No messages yet'
                        : 'Say hi and pick a time to play')}
            </LastMessage>
        </ChatButton>
    </li>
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
                <InboxHeading>Chats</InboxHeading>
                <Typography color="text.secondary">
                    No match chats yet. They open the week before each match.
                </Typography>
            </section>
        )
    }

    return (
        <section>
            <InboxHeading>Chats</InboxHeading>
            <CardList>
                {[...open, ...past].map((chat) => (
                    <ChatRow
                        chat={chat}
                        isCurrent={chat.matchId === currentId}
                        isOpen={open.includes(chat)}
                        key={chat.matchId}
                        name={nameOf(chat)}
                        when={whenOf(chat)}
                        onClick={() => onOpen(chat.matchId)}
                    />
                ))}
            </CardList>
        </section>
    )
}
