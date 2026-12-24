import { Box, Typography } from '@mui/material'

import { srOnly } from './sr-only'

/** Balls to win a game, the player's first. */
export const WeightPair: React.FC<{ weights: [mine: number, theirs: number] }> = ({
    weights: [mine, theirs],
}) => (
    <Typography
        component="span"
        sx={{ flexShrink: 0, fontSize: '1.7rem', lineHeight: 1 }}
        variant="h4"
    >
        <Box component="span" sx={srOnly}>
            Weight: you{' '}
        </Box>
        <Box component="span" sx={{ color: 'primary.main' }}>
            {mine}
        </Box>
        <Box component="span" sx={{ px: 0.4, color: 'text.secondary', fontWeight: 500 }}>
            :
        </Box>
        <Box component="span" sx={srOnly}>
            them{' '}
        </Box>
        <Box component="span" sx={{ color: 'info.main' }}>
            {theirs}
        </Box>
    </Typography>
)
