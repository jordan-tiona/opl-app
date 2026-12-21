import { Box, Typography } from '@mui/material'

import { LEAGUE_RULES } from '~/lib'

/** The league rules as a list. */
export const LeagueRules: React.FC<{ variant?: 'body1' | 'body2' }> = ({ variant = 'body1' }) => (
    <Box component="ul" sx={{ m: 0, pl: 3, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {LEAGUE_RULES.map((rule) => (
            <Typography color="text.secondary" component="li" key={rule.title} variant={variant}>
                <Box component="strong" sx={{ color: 'text.primary' }}>
                    {rule.title}
                </Box>{' '}
                {rule.text}
            </Typography>
        ))}
    </Box>
)
