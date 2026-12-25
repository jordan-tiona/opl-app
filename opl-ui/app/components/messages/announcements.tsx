import { Button, Chip, Collapse, Typography } from '@mui/material'
import { useState } from 'react'
import Markdown from 'react-markdown'

import { CardList, DeleteConfirmDialog, ExpandArrow } from '~/components/common'
import { DeleteIcon } from '~/components/icons'
import { type Message, parseUtc, useAuth, useSnackbar } from '~/lib'
import { useDeleteMessage, useMarkMessageRead, useMessages } from '~/lib/react-query'

import {
    Announcement,
    AnnouncementBody,
    AnnouncementButton,
    AnnouncementDate,
    Subject,
} from './announcements.styles'

const formatDate = (timestamp: string) => {
    const date = parseUtc(timestamp)
    const isThisYear = date.getFullYear() === new Date().getFullYear()

    return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: isThisYear ? undefined : 'numeric',
    })
}

/** The league's announcements. Tapping one opens it, which marks it read. */
export const Announcements: React.FC = () => {
    const { user } = useAuth()
    const { showSnackbar } = useSnackbar()
    const { data: messages } = useMessages()
    const markRead = useMarkMessageRead()
    const deleteMessage = useDeleteMessage()
    const [openId, setOpenId] = useState<number | null>(null)
    const [deleting, setDeleting] = useState<Message | null>(null)

    const handleToggle = ({ message_id, is_read }: Message) => {
        setOpenId(openId === message_id ? null : message_id)

        if (openId !== message_id && !is_read && user?.player_id) {
            markRead.mutate(message_id)
        }
    }

    const handleDelete = async () => {
        try {
            await deleteMessage.mutateAsync(deleting!.message_id)
            showSnackbar('Announcement deleted', 'success')
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to delete it', 'error')
        }

        setDeleting(null)
    }

    if (!messages) {
        return null
    }

    if (messages.length === 0) {
        return <Typography color="text.secondary">No announcements yet.</Typography>
    }

    return (
        <CardList>
            {messages.map((message) => {
                const { message_id: id, subject, body, created_at, is_read } = message
                const isOpen = openId === id
                // Only players have messages to read
                const isNew = !is_read && !!user?.player_id

                return (
                    <Announcement key={id}>
                        <AnnouncementButton
                            aria-controls={isOpen ? `announcement-${id}` : undefined}
                            aria-expanded={isOpen}
                            onClick={() => handleToggle(message)}
                        >
                            <Subject unread={isNew}>{subject}</Subject>
                            {isNew && (
                                <Chip
                                    color="error"
                                    label="New"
                                    size="small"
                                    sx={{ cursor: 'inherit' }}
                                />
                            )}
                            <AnnouncementDate>{formatDate(created_at)}</AnnouncementDate>
                            <ExpandArrow fontSize="small" open={isOpen} />
                        </AnnouncementButton>
                        <Collapse unmountOnExit id={`announcement-${id}`} in={isOpen}>
                            <AnnouncementBody>
                                <Markdown>{body}</Markdown>
                                {user?.is_admin && (
                                    <Button
                                        color="error"
                                        startIcon={<DeleteIcon />}
                                        sx={{ minHeight: 44 }}
                                        variant="outlined"
                                        onClick={() => setDeleting(message)}
                                    >
                                        Delete
                                    </Button>
                                )}
                            </AnnouncementBody>
                        </Collapse>
                    </Announcement>
                )
            })}
            {deleting && (
                <DeleteConfirmDialog
                    open
                    description={`"${deleting.subject}" will be deleted for everyone who got it.`}
                    isPending={deleteMessage.isPending}
                    title="Delete Announcement?"
                    onClose={() => setDeleting(null)}
                    onConfirm={handleDelete}
                />
            )}
        </CardList>
    )
}
