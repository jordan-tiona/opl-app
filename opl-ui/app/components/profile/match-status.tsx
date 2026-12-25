import { Box, Button, type ButtonProps, Chip, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router'

import {
    ChatIcon,
    CheckCircleIcon,
    ChevronRightIcon,
    ClockIcon,
    type IconComponent,
    WarningIcon,
} from '~/components/icons'
import type { Match, MatchState } from '~/lib'

type Status = NonNullable<MatchState['status']>

const ICONS: Record<Status['tone'], IconComponent> = {
    info: ClockIcon,
    success: CheckCircleIcon,
    warning: WarningIcon,
    error: WarningIcon,
}

/** Where a match stands, in words. */
export const MatchStatus: React.FC<{ status: Status }> = ({ status }) => {
    const Icon = ICONS[status.tone]

    return (
        <Box sx={{ display: 'flex', gap: 1.25, alignItems: 'flex-start' }}>
            <Icon color={status.tone} sx={{ fontSize: 22, mt: '1px' }} />
            <Typography fontWeight={600}>{status.text}</Typography>
        </Box>
    )
}

/** Opens the score or the dues, whichever is next for the match. */
export const MatchActionButton: React.FC<{
    match: Match
    action: NonNullable<MatchState['action']>
    size: ButtonProps['size']
    onPay: (match: Match) => void
}> = ({ match, action, size, onPay }) => (
    <Button
        {...(action.opens === 'score'
            ? { component: RouterLink, to: `/score/${match.match_id}` }
            : { onClick: () => onPay(match) })}
        endIcon={action.main && action.opens === 'score' ? <ChevronRightIcon /> : undefined}
        size={size}
        variant={action.main ? 'contained' : 'outlined'}
    >
        {action.label}
    </Button>
)

/** Opens the match's chat, and says how many messages in it are new. */
export const MessageButton: React.FC<{
    name: string
    unread: number
    size?: ButtonProps['size']
    onClick: () => void
}> = ({ name, unread, size, onClick }) => (
    <Button size={size} startIcon={<ChatIcon />} variant="outlined" onClick={onClick}>
        Message {name}
        {unread > 0 && (
            <Chip
                color="error"
                label={`${unread} new`}
                size="small"
                sx={{ ml: 1.25, cursor: 'inherit' }}
            />
        )}
    </Button>
)
