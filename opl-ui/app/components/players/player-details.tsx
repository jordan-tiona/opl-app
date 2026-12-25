import { Box, Chip, Link, Stack, Typography } from '@mui/material'
import { useNavigate } from 'react-router'

import {
    backTo,
    type Division,
    formatPaymentMethod,
    formatPhone,
    paymentNameOf,
    type Player,
} from '~/lib'

const Row: React.FC<React.PropsWithChildren<{ label: string }>> = ({ label, children }) => (
    <Box sx={{ display: 'flex', gap: 2 }}>
        <Typography color="text.secondary" component="dt" sx={{ width: 90, flexShrink: 0 }}>
            {label}
        </Typography>
        <Box component="dd" sx={{ m: 0, minWidth: 0, overflowWrap: 'anywhere' }}>
            {children}
        </Box>
    </Box>
)

/** How to reach a player, the emails they get, and their divisions. */
export const PlayerDetails: React.FC<{ player: Player; divisions: Division[] }> = ({
    player,
    divisions,
}) => {
    const navigate = useNavigate()
    const emails = [
        player.email_notifications && 'notifications',
        player.match_reminders && 'match reminders',
    ].filter(Boolean)
    // e.g. "$samk (Cash App)"
    const payments = ['cashapp', 'venmo', 'zelle']
        .map((method) => [paymentNameOf(player, method), formatPaymentMethod(method)])
        .filter(([name]) => name)
        .map(([name, method]) => `${name} (${method})`)

    return (
        <Stack component="dl" spacing={1.5} sx={{ m: 0 }}>
            <Row label="Email">
                {player.email ? <Link href={`mailto:${player.email}`}>{player.email}</Link> : 'None'}
            </Row>
            <Row label="Phone">
                {player.phone ? (
                    <Link href={`tel:${player.phone.replace(/\s/g, '')}`}>
                        {formatPhone(player.phone)}
                    </Link>
                ) : 'None'}
            </Row>
            <Row label="Pays from">
                {payments.length > 0 ? payments.join(', ') : 'Not filled in'}
            </Row>
            <Row label="Emails on">
                {emails.length > 0 ? emails.join(' and ').replace(/^./, (c) => c.toUpperCase()) : 'None'}
            </Row>
            <Row label="Divisions">
                {divisions.length === 0
                    ? 'None'
                    : divisions.map((d) => (
                          <Chip
                              clickable
                              key={d.division_id}
                              label={d.active ? d.name : `${d.name} (inactive)`}
                              sx={{ height: 36, mr: 0.75, mb: 0.75, borderRadius: 3 }}
                              variant="outlined"
                              onClick={() =>
                                  navigate(
                                      `/divisions/${d.division_id}`,
                                      backTo(`${player.first_name} ${player.last_name}`),
                                  )
                              }
                          />
                      ))}
            </Row>
        </Stack>
    )
}
