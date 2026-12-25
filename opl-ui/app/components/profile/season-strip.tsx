import { Link as RouterLink } from 'react-router'

import { ChevronRightIcon } from '~/components/icons'
import { ordinal } from '~/lib'

import { Label, Part, PartButton, Strip, Value } from './season-strip.styles'

export interface Season {
    /** Null until they've played */
    rank: number | null
    /** How many players are in the division */
    players: number
    wins: number
    losses: number
}

const Stat: React.FC<{ value: React.ReactNode; label: React.ReactNode }> = ({ value, label }) => (
    <>
        <Value>{value}</Value>
        <Label>{label}</Label>
    </>
)

/** Where the player stands, and their rating, which opens its history. */
export const SeasonStrip: React.FC<{
    season: Season | null
    rating: number
    ratingPath: string
}> = ({ season, rating, ratingPath }) => (
    <Strip aria-label="Your season">
        {season && (
            <>
                <Part>
                    <Stat
                        label={`of ${season.players}`}
                        value={season.rank ? ordinal(season.rank) : '–'}
                    />
                </Part>
                <Part>
                    <Stat label="matches" value={`${season.wins}–${season.losses}`} />
                </Part>
            </>
        )}
        <PartButton component={RouterLink} to={ratingPath}>
            <Stat
                label={
                    <>
                        rating
                        <ChevronRightIcon sx={{ fontSize: 16, mr: -0.5 }} />
                    </>
                }
                value={rating}
            />
        </PartButton>
    </Strip>
)
