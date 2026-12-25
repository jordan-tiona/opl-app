import { ButtonBase } from '@mui/material'
import { styled } from '@mui/material/styles'

/** Named above each group in the inbox */
export const InboxHeading = styled('h2')(({ theme }) => ({
    ...theme.typography.body2,
    margin: theme.spacing(0, 0, 1.25),
    color: theme.palette.text.secondary,
    fontWeight: 700,
    letterSpacing: '0.09em',
    textTransform: 'uppercase',
}))

/** Greyed out when the chat is closed */
export const ChatButton = styled(ButtonBase, {
    shouldForwardProp: (prop) => prop !== 'closed',
})<{ closed: boolean }>(({ theme, closed }) => ({
    position: 'relative',
    display: 'block',
    width: '100%',
    minHeight: 76,
    padding: theme.spacing(1.5, 1.75, 1.5, 2.5),
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: 16,
    backgroundColor: closed ? 'transparent' : theme.palette.background.paper,
    textAlign: 'left',
    '&:hover': { backgroundColor: theme.palette.background.raised },
    // The one that's open next to the list
    '&[aria-current]': {
        borderColor: theme.palette.text.secondary,
        backgroundColor: theme.palette.background.raised,
    },
    // The colored bar at the left
    '&::before': {
        content: '""',
        position: 'absolute',
        left: 0,
        top: 12,
        bottom: 12,
        width: 5,
        borderRadius: '0 4px 4px 0',
        backgroundColor: closed ? theme.palette.divider : theme.palette.info.main,
    },
}))

export const ChatTop = styled('span')(({ theme }) => ({
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1),
}))

const oneLine = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } as const

export const ChatName = styled('span')<{ closed: boolean; unread: boolean }>(
    ({ theme, closed, unread }) => ({
        ...theme.typography.body1,
        ...oneLine,
        flexGrow: 1,
        color: closed ? theme.palette.text.secondary : theme.palette.text.primary,
        fontSize: '1.15rem',
        fontWeight: unread ? 700 : 600,
    }),
)

export const ChatWeek = styled('span')(({ theme }) => ({
    ...theme.typography.body2,
    display: 'block',
    color: theme.palette.text.secondary,
}))

export const LastMessage = styled('span')<{ unread: boolean }>(({ theme, unread }) => ({
    ...theme.typography.body1,
    ...oneLine,
    display: 'block',
    color: unread ? theme.palette.text.primary : theme.palette.text.secondary,
}))
