import { Box, ButtonBase, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router'

import { ChevronRightIcon } from '~/components/icons'
import { ordinal } from '~/lib'

export interface Season {
    /** Null until they've played */
    rank: number | null
    /** How many players are in the division */
    players: number
    wins: number
    losses: number
}

const cellSx = {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    minWidth: 0,
    px: 1,
    py: 1.5,
} as const

const Stat: React.FC<{ value: React.ReactNode; label: React.ReactNode }> = ({ value, label }) => (
    <>
        <Typography component="span" sx={{ lineHeight: 1, textTransform: 'none' }} variant="h3">
            {value}
        </Typography>
        <Typography
            color="text.secondary"
            component="span"
            sx={{ display: 'inline-flex', alignItems: 'center' }}
            variant="body2"
        >
            {label}
        </Typography>
    </>
)

/** Where the player stands, and their rating, which opens its history. */
export const SeasonStrip: React.FC<{
    season: Season | null
    rating: number
    ratingPath: string
}> = ({ season, rating, ratingPath }) => (
    <Box
        aria-label="Your season"
        component="section"
        sx={{
            display: 'flex',
            overflow: 'hidden',
            border: 1,
            borderColor: 'divider',
            borderRadius: 4,
            bgcolor: 'background.paper',
            '& > * + *': { borderLeft: 1, borderColor: 'divider' },
        }}
    >
        {season && (
            <>
                <Box sx={cellSx}>
                    <Stat
                        label={`of ${season.players}`}
                        value={season.rank ? ordinal(season.rank) : '–'}
                    />
                </Box>
                <Box sx={cellSx}>
                    <Stat label="matches" value={`${season.wins}–${season.losses}`} />
                </Box>
            </>
        )}
        <ButtonBase
            component={RouterLink}
            sx={{
                ...cellSx,
                '&:hover': { bgcolor: 'background.raised' },
                // The strip would cut off an outline around it
                '&.Mui-focusVisible': { outlineOffset: -3 },
            }}
            to={ratingPath}
        >
            <Stat
                label={
                    <>
                        rating
                        <ChevronRightIcon sx={{ fontSize: 16, mr: -0.5 }} />
                    </>
                }
                value={rating}
            />
        </ButtonBase>
    </Box>
)
