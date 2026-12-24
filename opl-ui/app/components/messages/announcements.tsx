import { Box, Button, ButtonBase, Chip, Collapse, Typography } from '@mui/material'
import { useState } from 'react'
import Markdown from 'react-markdown'

import { DeleteConfirmDialog } from '~/components/common'
import { DeleteIcon, ExpandMoreIcon } from '~/components/icons'
import { type Message, parseUtc, useAuth, useSnackbar } from '~/lib'
import { useDeleteMessage, useMarkMessageRead, useMessages } from '~/lib/react-query'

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
        <Box
            component="ul"
            sx={{ display: 'flex', flexDirection: 'column', gap: 1, m: 0, p: 0, listStyle: 'none' }}
        >
            {messages.map((message) => {
                const { message_id: id, subject, body, created_at, is_read } = message
                const isOpen = openId === id
                // Only players have messages to read
                const isNew = !is_read && !!user?.player_id

                return (
                    <Box
                        component="li"
                        key={id}
                        sx={{
                            overflow: 'hidden',
                            border: 1,
                            borderColor: 'divider',
                            borderRadius: 4,
                            bgcolor: 'background.paper',
                        }}
                    >
                        <ButtonBase
                            aria-controls={isOpen ? `announcement-${id}` : undefined}
                            aria-expanded={isOpen}
                            sx={{
                                display: 'flex',
                                gap: 1.5,
                                width: '100%',
                                minHeight: 60,
                                px: 1.75,
                                py: 1.25,
                                textAlign: 'left',
                                '&:hover': { bgcolor: 'background.raised' },
                                '&.Mui-focusVisible': { outlineOffset: -3 },
                            }}
                            onClick={() => handleToggle(message)}
                        >
                            <Typography
                                component="span"
                                fontWeight={isNew ? 700 : 600}
                                sx={{ flexGrow: 1, minWidth: 0, overflowWrap: 'anywhere' }}
                            >
                                {subject}
                            </Typography>
                            {isNew && (
                                <Chip
                                    color="error"
                                    label="New"
                                    size="small"
                                    sx={{ cursor: 'inherit' }}
                                />
                            )}
                            <Typography
                                color="text.secondary"
                                component="span"
                                sx={{ flexShrink: 0 }}
                                variant="body2"
                            >
                                {formatDate(created_at)}
                            </Typography>
                            <ExpandMoreIcon
                                fontSize="small"
                                sx={{
                                    transform: isOpen ? 'rotate(180deg)' : undefined,
                                    transition: 'transform 0.2s',
                                }}
                            />
                        </ButtonBase>
                        <Collapse unmountOnExit id={`announcement-${id}`} in={isOpen}>
                            <Box
                                sx={{
                                    px: 1.75,
                                    pb: 1.75,
                                    maxWidth: '65ch',
                                    lineHeight: 1.5,
                                    overflowWrap: 'anywhere',
                                    '& > :first-of-type': { mt: 0 },
                                    '& > :last-child': { mb: 0 },
                                    '& a': { color: 'inherit' },
                                }}
                            >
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
                            </Box>
                        </Collapse>
                    </Box>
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
        </Box>
    )
}
