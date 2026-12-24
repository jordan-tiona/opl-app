import {
    Autocomplete,
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControlLabel,
    MenuItem,
    Stack,
    Switch,
    TextField,
    Typography,
} from '@mui/material'
import { useState } from 'react'
import Markdown from 'react-markdown'

import { PageTabs } from '~/components/common'
import { SendIcon } from '~/components/icons'
import { type MessageInput, type Player, useSnackbar } from '~/lib'
import { useCreateMessage, useDivisions, usePlayers } from '~/lib/react-query'

const RECIPIENTS = [
    { value: 'league', label: 'Everyone' },
    { value: 'division', label: 'Division' },
    { value: 'player', label: 'Players' },
] as const

/** Writes an announcement to everyone, a division or some players. */
export const ComposeDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
    const [subject, setSubject] = useState('')
    const [body, setBody] = useState('')
    const [to, setTo] = useState<MessageInput['recipient_type']>('league')
    const [selectedPlayers, setSelectedPlayers] = useState<Player[]>([])
    const [divisionId, setDivisionId] = useState<number | null>(null)
    const [sendEmail, setSendEmail] = useState(false)
    const [showPreview, setShowPreview] = useState(false)
    const { data: players } = usePlayers()
    const { data: divisions } = useDivisions()
    const { showSnackbar } = useSnackbar()
    const createMessage = useCreateMessage()

    const canSend =
        !!subject.trim() &&
        !!body.trim() &&
        (to === 'league' ||
            (to === 'player' && selectedPlayers.length > 0) ||
            (to === 'division' && divisionId !== null))

    const handleSend = async () => {
        try {
            await createMessage.mutateAsync({
                subject,
                body,
                recipient_type: to,
                ...(to === 'player' && { player_ids: selectedPlayers.map((p) => p.player_id) }),
                ...(to === 'division' && { recipient_id: divisionId }),
                ...(sendEmail && { send_email: true }),
            })
            showSnackbar('Announcement sent', 'success')
            onClose()
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to send it', 'error')
        }
    }

    return (
        <Dialog fullWidth open maxWidth="sm" onClose={onClose}>
            <DialogTitle>New Announcement</DialogTitle>
            <DialogContent>
                <PageTabs
                    fullWidth
                    label="Send to"
                    tabs={[...RECIPIENTS]}
                    value={to}
                    onChange={setTo}
                />
                <Stack spacing={2.5}>
                    {to === 'player' && (
                        <Autocomplete
                            multiple
                            getOptionKey={(p) => p.player_id}
                            getOptionLabel={(p) => `${p.first_name} ${p.last_name}`}
                            options={players ?? []}
                            renderInput={(params) => <TextField {...params} label="Players" />}
                            value={selectedPlayers}
                            onChange={(_, value) => setSelectedPlayers(value)}
                        />
                    )}
                    {to === 'division' && (
                        <TextField
                            select
                            label="Division"
                            value={divisionId ?? ''}
                            onChange={(e) => setDivisionId(Number(e.target.value))}
                        >
                            {divisions?.map((d) => (
                                <MenuItem key={d.division_id} value={d.division_id}>
                                    {d.name}
                                </MenuItem>
                            ))}
                        </TextField>
                    )}
                    <TextField
                        label="Subject"
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                    />
                    <TextField
                        multiline
                        helperText="You can use Markdown, like **bold** and [a link](https://csopl.com)."
                        label="Message"
                        minRows={6}
                        value={body}
                        onChange={(e) => setBody(e.target.value)}
                    />
                    <Button
                        disabled={!body.trim()}
                        sx={{ alignSelf: 'flex-start' }}
                        variant="outlined"
                        onClick={() => setShowPreview(!showPreview)}
                    >
                        {showPreview ? 'Hide Preview' : 'Show Preview'}
                    </Button>
                    {showPreview && (
                        <Box
                            sx={{
                                px: 2,
                                py: 1.5,
                                borderRadius: 4,
                                bgcolor: 'background.raised',
                                overflowWrap: 'anywhere',
                                '& a': { color: 'inherit' },
                            }}
                        >
                            <Typography fontWeight={700}>{subject}</Typography>
                            <Markdown>{body}</Markdown>
                        </Box>
                    )}
                    <FormControlLabel
                        control={
                            <Switch
                                checked={sendEmail}
                                onChange={(_, checked) => setSendEmail(checked)}
                            />
                        }
                        label="Also email it, to players who get emails"
                    />
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>Cancel</Button>
                <Button
                    disabled={!canSend || createMessage.isPending}
                    startIcon={<SendIcon />}
                    variant="contained"
                    onClick={handleSend}
                >
                    {createMessage.isPending ? 'Sending...' : 'Send'}
                </Button>
            </DialogActions>
        </Dialog>
    )
}
