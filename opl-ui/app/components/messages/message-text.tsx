import {
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogContentText,
    DialogTitle,
    Link,
} from '@mui/material'
import { useState } from 'react'

import { splitLinks } from '~/lib'

/** The site answers with and without www. */
const isOurSite = ({ host }: URL): boolean =>
    ['csopl.com', 'www.csopl.com', window.location.host].includes(host)

const NEW_TAB = { target: '_blank', rel: 'noopener noreferrer' }

interface ExternalLinkDialogProps {
    url: URL
    onClose: () => void
}

const ExternalLinkDialog: React.FC<ExternalLinkDialogProps> = ({ url, onClose }) => (
    <Dialog fullWidth open maxWidth="xs" onClose={onClose}>
        <DialogTitle>Open an external site?</DialogTitle>
        <DialogContent>
            <DialogContentText>
                This link goes to <strong>{url.hostname}</strong>, which isn&apos;t part of CSOPL.
                Check the address carefully before you open it.
            </DialogContentText>
            <Box
                sx={{
                    mt: 2,
                    p: 1.5,
                    borderRadius: 1,
                    bgcolor: 'action.selected',
                    fontFamily: 'monospace',
                    overflowWrap: 'anywhere',
                }}
            >
                {url.href}
            </Box>
        </DialogContent>
        <DialogActions>
            <Button onClick={onClose}>Cancel</Button>
            <Button {...NEW_TAB} href={url.href} variant="contained" onClick={onClose}>
                Open site
            </Button>
        </DialogActions>
    </Dialog>
)

/** What a player wrote, with its web addresses clickable. Other sites get a warning first. */
export const MessageText: React.FC<{ text: string }> = ({ text }) => {
    const [opening, setOpening] = useState<URL | null>(null)

    return (
        <>
            {splitLinks(text).map(({ text: part, url }, i) => {
                if (!url) {
                    return part
                }

                if (isOurSite(url)) {
                    return (
                        <Link {...NEW_TAB} color="inherit" href={url.href} key={i}>
                            {part}
                        </Link>
                    )
                }

                // A button, so that it can't be opened in a new tab without the warning
                return (
                    <Link
                        color="inherit"
                        component="button"
                        key={i}
                        sx={{ display: 'inline', font: 'inherit', textAlign: 'left', verticalAlign: 'baseline', overflowWrap: 'anywhere' }}
                        type="button"
                        onClick={() => setOpening(url)}
                    >
                        {part}
                    </Link>
                )
            })}
            {opening && <ExternalLinkDialog url={opening} onClose={() => setOpening(null)} />}
        </>
    )
}
