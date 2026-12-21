import { Box, Typography, useMediaQuery, useTheme } from '@mui/material'
import { useState } from 'react'

import { needsAdminLook, type Player, type Session } from '~/lib'
import { useMatches } from '~/lib/react-query'

import { MatchAccordion } from './match-accordion'
import { MatchCard } from './match-card'

interface DisputedMatchesProps {
    session: Session
    players: Player[]
}

/** Matches whose players couldn't agree on the score, and ones the rules voided this past week.
 * Shows nothing when there are none. */
export const DisputedMatches: React.FC<DisputedMatchesProps> = ({ session, players }) => {
    const theme = useTheme()
    const isMobile = useMediaQuery(theme.breakpoints.down('md'))
    const [expandedId, setExpandedId] = useState<number | null>(null)
    const { data: matches } = useMatches({ session_id: session.session_id, completed: false })
    const disputed = matches?.filter((m) => needsAdminLook(m)) ?? []

    if (disputed.length === 0) {
        return null
    }

    const MatchItem = isMobile ? MatchCard : MatchAccordion

    return (
        <Box sx={{ mt: 4 }}>
            <Typography gutterBottom variant="h5">
                Disputed Scores - {session.name}
            </Typography>
            {disputed.map((match) => (
                <MatchItem
                    expanded={expandedId === match.match_id}
                    key={match.match_id}
                    match={match}
                    players={players}
                    onToggle={(id) => setExpandedId((prev) => (prev === id ? null : id))}
                />
            ))}
        </Box>
    )
}
