import { IconButton } from '@mui/material'
import { styled } from '@mui/material/styles'

export const Chat = styled('div')({
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    minHeight: 0,
})

export const ChatHeader = styled('div')<{ hasStart: boolean; hasEnd: boolean }>(
    ({ theme, hasStart, hasEnd }) => ({
        display: 'flex',
        alignItems: 'center',
        gap: theme.spacing(1),
        flexShrink: 0,
        minHeight: 76,
        paddingTop: 'max(10px, env(safe-area-inset-top))',
        paddingBottom: theme.spacing(1.25),
        // A button has space of its own
        paddingLeft: theme.spacing(hasStart ? 1 : 2),
        paddingRight: theme.spacing(hasEnd ? 1 : 2),
        borderBottom: `1px solid ${theme.palette.divider}`,
        [theme.breakpoints.up('md')]: {
            paddingLeft: hasStart ? undefined : theme.spacing(3),
            paddingRight: hasEnd ? undefined : theme.spacing(3),
        },
    }),
)

export const ChatTitle = styled('div')({
    flexGrow: 1,
    minWidth: 0,
})

export const ChatName = styled('h2')(({ theme }) => ({
    ...theme.typography.h5,
    margin: 0,
    lineHeight: 1.1,
    overflowWrap: 'anywhere',
}))

export const ChatWeight = styled('div')({
    lineHeight: 1,
    textAlign: 'right',
})

export const PrivacyNote = styled('p')(({ theme }) => ({
    ...theme.typography.body2,
    flexShrink: 0,
    margin: 0,
    padding: theme.spacing(1, 2),
    backgroundColor: theme.palette.background.raised,
    color: theme.palette.text.secondary,
    textAlign: 'center',
}))

export const MessageLog = styled('div')(({ theme }) => ({
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    gap: theme.spacing(1.5),
    minHeight: 0,
    padding: theme.spacing(2),
    overflowY: 'auto',
    [theme.breakpoints.up('md')]: { padding: theme.spacing(2, 3) },
}))

/** A message and its time, on the side of whoever sent it */
export const Message = styled('div')<{ side: 'left' | 'right' }>(({ theme, side }) => ({
    alignSelf: side === 'right' ? 'flex-end' : 'flex-start',
    maxWidth: '80%',
    textAlign: side,
    [theme.breakpoints.up('md')]: { maxWidth: 'min(75%, 560px)' },
}))

export const MessageBubble = styled('div')<{ side: 'left' | 'right' }>(({ theme, side }) => ({
    padding: theme.spacing(1.25, 1.75),
    borderRadius: '18px 18px 18px 5px',
    backgroundColor: theme.palette.background.raised,
    color: theme.palette.text.primary,
    lineHeight: 1.4,
    textAlign: 'left',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
    ...(side === 'right' && {
        borderRadius: '18px 18px 5px 18px',
        backgroundColor: theme.palette.primary.main,
        color: theme.palette.primary.contrastText,
        fontWeight: 500,
    }),
}))

export const MessageTime = styled('span')(({ theme }) => ({
    ...theme.typography.caption,
    display: 'block',
    margin: theme.spacing(0.5, 0.5, 0),
    color: theme.palette.text.secondary,
}))

export const Composer = styled('div')(({ theme }) => ({
    display: 'flex',
    alignItems: 'flex-end',
    gap: theme.spacing(1),
    flexShrink: 0,
    padding: theme.spacing(1.5, 1.75, 0),
    paddingBottom: 'max(12px, env(safe-area-inset-bottom))',
    borderTop: `1px solid ${theme.palette.divider}`,
    [theme.breakpoints.up('md')]: {
        paddingLeft: theme.spacing(3),
        paddingRight: theme.spacing(3),
    },
}))

export const SendButton = styled(IconButton)(({ theme }) => ({
    flexShrink: 0,
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: theme.palette.primary.main,
    color: theme.palette.primary.contrastText,
    '&:hover': { backgroundColor: theme.palette.primary.dark },
    '&.Mui-disabled': { backgroundColor: theme.palette.background.raised },
}))

/** Takes the composer's place when the chat isn't open */
export const ClosedNote = styled('p')(({ theme }) => ({
    ...theme.typography.body1,
    flexGrow: 1,
    margin: 0,
    padding: theme.spacing(1, 0),
    color: theme.palette.text.secondary,
    textAlign: 'center',
}))
