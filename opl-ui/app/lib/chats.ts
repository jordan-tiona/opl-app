import type { Match, MatchChatSummary } from './types'
import { isChatOpen } from './utils'

/** A row in the inbox. A chat for a match still to play is there before anyone has written in it. */
export interface InboxChat {
    matchId: number
    scheduledDate: string
    /** The match, unless it's been deleted since */
    match?: Match
    lastMessage: string | null
    unread: number
}

const byDate = (a: InboxChat, b: InboxChat): number =>
    new Date(a.scheduledDate).getTime() - new Date(b.scheduledDate).getTime()

/** A player's chats: the ones they can still write in, soonest match first, then the rest. */
export const groupChats = (
    chats: MatchChatSummary[],
    matches: Match[],
    now = new Date(),
): { open: InboxChat[]; past: InboxChat[] } => {
    const written = chats.map((chat) => ({
        matchId: chat.match_id,
        scheduledDate: chat.scheduled_date,
        match: matches.find((m) => m.match_id === chat.match_id),
        lastMessage: chat.last_message,
        unread: chat.unread_count,
    }))
    // Once a match is over, there's nothing left to arrange
    const unwritten = matches
        .filter(
            (m) =>
                isChatOpen(m, now) &&
                !m.completed &&
                !m.incompleted &&
                !chats.some((c) => c.match_id === m.match_id),
        )
        .map((match) => ({
            matchId: match.match_id,
            scheduledDate: match.scheduled_date,
            match,
            lastMessage: null,
            unread: 0,
        }))
    const isOpen = ({ match }: InboxChat) => !!match && isChatOpen(match, now)

    return {
        open: [...written.filter(isOpen), ...unwritten].sort(byDate),
        past: written.filter((c) => !isOpen(c)).sort((a, b) => byDate(b, a)),
    }
}
