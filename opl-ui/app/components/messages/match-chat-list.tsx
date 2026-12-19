import { Badge, Box, Card, CardActionArea, CardContent, Typography } from '@mui/material'

import { useMatchChats } from '~/lib/react-query'
import { formatMatchWeek } from '~/lib/utils'

interface MatchChatListProps {
    onOpen: (matchId: number) => void
}

export const MatchChatList: React.FC<MatchChatListProps> = ({ onOpen }) => {
    const { data: chats } = useMatchChats()

    if (!chats) {
        return null
    }

    if (chats.length === 0) {
        return (
            <Typography color="text.secondary">
                No match chats yet. To message your opponent, use the chat button next to the match
                on your profile.
            </Typography>
        )
    }

    return (
        <>
            {chats.map((chat) => (
                <Card key={chat.match_id} sx={{ mb: 1 }}>
                    <CardActionArea onClick={() => onOpen(chat.match_id)}>
                        <CardContent>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                <Typography
                                    sx={{ flexGrow: 1, fontWeight: chat.unread_count ? 'bold' : 'normal' }}
                                    variant="subtitle1"
                                >
                                    {chat.opponent_name}
                                </Typography>
                                <Badge badgeContent={chat.unread_count} color="error" sx={{ mr: 1 }} />
                                <Typography color="text.secondary" variant="caption">
                                    {formatMatchWeek(chat.scheduled_date)}
                                </Typography>
                            </Box>
                            <Typography noWrap color="text.secondary" variant="body2">
                                {chat.last_message}
                            </Typography>
                        </CardContent>
                    </CardActionArea>
                </Card>
            ))}
        </>
    )
}
