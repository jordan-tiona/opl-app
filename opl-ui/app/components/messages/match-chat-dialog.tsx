import { Dialog, IconButton, useMediaQuery, useTheme } from '@mui/material'
import { useId } from 'react'

import { ArrowBackIcon, CloseIcon } from '~/components/icons'

import { MatchChat } from './match-chat'

interface MatchChatDialogProps {
    matchId: number
    onClose: () => void
}

/** A match's chat over the page: the whole screen on a phone. */
export const MatchChatDialog: React.FC<MatchChatDialogProps> = ({ matchId, onClose }) => {
    const theme = useTheme()
    const isMobile = useMediaQuery(theme.breakpoints.down('md'))
    const titleId = useId()

    return (
        <Dialog
            fullWidth
            open
            aria-labelledby={titleId}
            fullScreen={isMobile}
            maxWidth="sm"
            slotProps={{ paper: { sx: { height: { md: 'min(720px, calc(100dvh - 64px))' } } } }}
            onClose={onClose}
        >
            <MatchChat
                end={
                    !isMobile && (
                        <IconButton aria-label="Close" onClick={onClose}>
                            <CloseIcon />
                        </IconButton>
                    )
                }
                matchId={matchId}
                start={
                    isMobile && (
                        <IconButton aria-label="Back" sx={{ width: 48, height: 48 }} onClick={onClose}>
                            <ArrowBackIcon />
                        </IconButton>
                    )
                }
                titleId={titleId}
            />
        </Dialog>
    )
}
