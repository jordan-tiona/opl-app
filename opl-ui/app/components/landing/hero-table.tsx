import { Box, keyframes, useTheme } from '@mui/material'

/** A full rack, from the back row to the ball nearest the breaker */
const RACK = [0, 1, 2, 3, 4].flatMap((row) =>
    Array.from({ length: 5 - row }, (_, i) => ({
        x: 260 + (i - (4 - row) / 2) * 35,
        y: 150 + row * 30.5,
    })),
)

const POCKET = { x: 54, y: 54 }
const [sunk, ...racked] = RACK

const roll = keyframes({
    from: { transform: `translate(${sunk.x - POCKET.x}px, ${sunk.y - POCKET.y}px)` },
    to: { transform: 'none' },
})

/** The foot end of a table, as the breaker sees it. One ball rolls into their pocket, once. */
export const HeroTable: React.FC = () => {
    const { palette, typography } = useTheme()
    const mine = palette.primary.main
    const theirs = palette.info.main

    return (
        <Box
            aria-label="The foot end of a pool table with the balls racked. One corner pocket needs 9 balls and the other needs 7."
            component="svg"
            role="img"
            sx={{
                display: 'block',
                width: '100%',
                maxWidth: { xs: 520, md: 'none' },
                mx: 'auto',
                mask: 'linear-gradient(#000 55%, transparent 97%)',
            }}
            viewBox="0 0 520 470"
        >
            <rect fill="#1b2440" height="560" rx="40" width="492" x="14" y="14" />
            <rect fill="#0f1730" height="540" rx="10" width="420" x="50" y="50" />
            <g fill={palette.secondary.dark}>
                {[155, 260, 365].map((x) => (
                    <circle cx={x} cy="32" key={x} r="4" />
                ))}
                {[160, 265, 370].flatMap((y) =>
                    [32, 488].map((x) => <circle cx={x} cy={y} key={`${x}-${y}`} r="4" />),
                )}
            </g>
            <g fill={palette.background.default} strokeWidth="10">
                <circle cx={POCKET.x} cy={POCKET.y} r="41" stroke={mine} />
                <circle cx="466" cy="54" r="41" stroke={theirs} />
            </g>
            <g fontFamily={typography.h1.fontFamily} fontSize="31" fontWeight="800" letterSpacing=".5">
                <text fill={mine} x="70" y="132">
                    NEEDS 9
                </text>
                <text fill={theirs} textAnchor="end" x="450" y="132">
                    NEEDS 7
                </text>
            </g>
            <g fill="#d5dcea">
                {racked.map(({ x, y }) => (
                    <circle cx={x} cy={y} key={`${x}-${y}`} r="16" />
                ))}
            </g>
            <Box
                component="circle"
                cx={POCKET.x}
                cy={POCKET.y}
                fill={mine}
                r="19"
                sx={{
                    '@media (prefers-reduced-motion: no-preference)': {
                        animation: `${roll} 1.1s cubic-bezier(.2, .7, .3, 1) .5s backwards`,
                    },
                }}
            />
        </Box>
    )
}
