import { Box, Typography, useMediaQuery, useTheme } from '@mui/material'
import { useState } from 'react'

import type { Player, Session } from '~/lib'
import { useMatchesToSettle } from '~/lib/react-query'

import { MatchAccordion } from './match-accordion'
import { MatchCard } from './match-card'

interface MatchesToSettleProps {
    /** Every session, ended and deleted ones too, to name the one each match is from */
    sessions: Session[]
    /** Every player, removed ones too */
    players: Player[]
}

/** Matches waiting on the admin. Shows nothing when there are none. */
export const MatchesToSettle: React.FC<MatchesToSettleProps> = ({ sessions, players }) => {
    const theme = useTheme()
    const isMobile = useMediaQuery(theme.breakpoints.down('md'))
    const [expandedId, setExpandedId] = useState<number | null>(null)
    const { data: matches } = useMatchesToSettle()

    if (!matches?.length) {
        return null
    }

    const MatchItem = isMobile ? MatchCard : MatchAccordion

    return (
        <Box sx={{ mt: 4 }}>
            <Typography gutterBottom variant="h5">
                Scores to Settle
            </Typography>
            <Typography color="text.secondary" sx={{ mb: 2 }} variant="body2">
                Scores the players couldn&apos;t agree on, matches voided this past week, and matches
                that can&apos;t be finished because a player was removed.
            </Typography>
            {matches.map((match) => (
                <MatchItem
                    expanded={expandedId === match.match_id}
                    key={match.match_id}
                    match={match}
                    players={players}
                    sessionName={sessions.find((s) => s.session_id === match.session_id)?.name}
                    onToggle={(id) => setExpandedId((prev) => (prev === id ? null : id))}
                />
            ))}
        </Box>
    )
}
