import { Link as RouterLink } from 'react-router'

import { ChevronRightIcon } from '~/components/icons'
import { ordinal } from '~/lib'

import { Label, Part, Strip, Value } from './season-strip.styles'

export interface Season {
    /** Null until they've played */
    rank: number | null
    /** How many players are in the division */
    players: number
    wins: number
    losses: number
}

const Stat: React.FC<{ value: string | number; label: string; to: string }> = ({
    value,
    label,
    to,
}) => (
    <Part component={RouterLink} to={to}>
        <Value>{value}</Value>
        <Label>
            {label}
            <ChevronRightIcon sx={{ fontSize: 16, mr: -0.5 }} />
        </Label>
    </Part>
)

/** Where the player stands. Each number opens the page it comes from. */
export const SeasonStrip: React.FC<{
    season: Season | null
    rating: number
    paths: { standings: string; played: string; rating: string }
}> = ({ season, rating, paths }) => (
    <Strip aria-label="Your season">
        {season && (
            <>
                <Stat
                    label={`of ${season.players}`}
                    to={paths.standings}
                    value={season.rank ? ordinal(season.rank) : '–'}
                />
                <Stat
                    label="matches"
                    to={paths.played}
                    value={`${season.wins}–${season.losses}`}
                />
            </>
        )}
        <Stat label="rating" to={paths.rating} value={rating} />
    </Strip>
)
