import { Box, ButtonBase, Typography } from '@mui/material'

import { AddIcon } from '~/components/icons'
import type { GameScore } from '~/lib'

/** How far below zero fouls can take a player */
const MIN_BALLS = -3

/** Where a phone on its side is too short for one half above the other */
const SHORT = '@media (orientation: landscape) and (max-height: 560px)'

/** The whole screen on a phone, over the tabs. On a desktop, about a phone's size in the middle. */
export const ScoreFrame: React.FC<React.PropsWithChildren> = ({ children }) => (
    <Box
        data-scoreboard
        sx={{
            position: { xs: 'fixed', md: 'static' },
            inset: 0,
            // Above the tabs, and below anything that opens
            zIndex: (t) => t.zIndex.modal - 1,
            display: 'flex',
            flexDirection: 'column',
            width: { md: 440 },
            height: { md: 'min(820px, calc(100dvh - 48px))' },
            mx: 'auto',
            overflow: 'hidden auto',
            overscrollBehavior: 'none',
            border: { xs: 0, md: 1 },
            // Per breakpoint like the border, which would otherwise reset the color
            borderColor: { xs: 'divider', md: 'divider' },
            borderRadius: { md: 6.5 },
            bgcolor: 'background.default',
        }}
    >
        {children}
    </Box>
)

/** The bar at the top: buttons on both sides of a title. */
export const ScoreHeader: React.FC<{
    title: string
    subtitle: React.ReactNode
    left: React.ReactNode
    right: React.ReactNode
}> = ({ title, subtitle, left, right }) => (
    <Box
        component="header"
        sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 0.75,
            flexShrink: 0,
            p: 1.25,
            pt: 'max(8px, env(safe-area-inset-top))',
            pb: 1,
            borderBottom: 1,
            borderColor: 'divider',
        }}
    >
        {left}
        <Box sx={{ flexGrow: 1, minWidth: 0, textAlign: 'center' }}>
            <Typography noWrap component="h1" sx={{ fontSize: 'clamp(1.1rem, 5.6vw, 1.35rem)', lineHeight: 1.1 }} variant="h5">
                {title}
            </Typography>
            <Typography color="text.secondary" sx={{ lineHeight: 1.2 }} variant="body2">
                {subtitle}
            </Typography>
        </Box>
        {right}
    </Box>
)

interface HalfProps {
    /** "You", or the opponent's first name */
    name: string
    balls: number
    weight: number
    wins: number
    race: number
    color: 'primary' | 'info'
    /** Turned around, for a player across the table */
    flipped?: boolean
    onChange: (balls: number) => void
}

const Half: React.FC<HalfProps> = ({
    name,
    balls,
    weight,
    wins,
    race,
    color,
    flipped = false,
    onChange,
}) => {
    const isMe = name === 'You'
    const who = isMe ? 'you' : name
    const main = `${color}.main`

    return (
        <Box
            aria-label={name}
            component="section"
            sx={{
                position: 'relative',
                display: 'flex',
                flex: '1 0 0',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 1,
                minWidth: 0,
                p: 2,
                pt: 1.5,
                transform: flipped ? 'rotate(180deg)' : undefined,
                transition: 'transform 0.25s',
                '&::before': {
                    content: '""',
                    position: 'absolute',
                    left: 0,
                    top: 14,
                    bottom: 14,
                    width: 5,
                    borderRadius: '0 4px 4px 0',
                    bgcolor: main,
                },
            }}
        >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                <Typography
                    noWrap
                    color={main}
                    component="h2"
                    sx={{ fontSize: '1.6rem', lineHeight: 1.1 }}
                    variant="h4"
                >
                    {name}
                </Typography>
                <Typography color="text.secondary" sx={{ flexShrink: 0 }}>
                    {isMe ? 'need' : 'needs'} {weight}
                </Typography>
                <Box
                    aria-label={`Games won: ${wins}`}
                    role="img"
                    sx={{ display: 'flex', gap: 0.75, ml: 'auto', flexShrink: 0 }}
                >
                    {Array.from({ length: race }, (_, i) => (
                        <Box
                            key={i}
                            sx={{
                                width: 14,
                                height: 14,
                                border: 2,
                                borderColor: i < wins ? main : 'text.secondary',
                                borderRadius: '50%',
                                bgcolor: i < wins ? main : undefined,
                            }}
                        />
                    ))}
                </Box>
            </Box>

            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'baseline',
                    justifyContent: 'center',
                    gap: 1.25,
                    fontVariantNumeric: 'tabular-nums',
                }}
            >
                <Typography
                    color={balls < 0 ? 'error.main' : 'text.primary'}
                    component="span"
                    sx={{
                        fontSize: 'clamp(64px, 17dvh, 150px)',
                        lineHeight: 0.85,
                        [SHORT]: { fontSize: '25dvh' },
                    }}
                    variant="h1"
                >
                    {String(balls).replace('-', '−')}
                </Typography>
                <Typography color="text.secondary" component="span" sx={{ fontWeight: 600 }} variant="h3">
                    / {weight}
                </Typography>
            </Box>

            {balls < 0 ? (
                <Typography
                    color="error.main"
                    fontWeight={700}
                    sx={{ height: 14, lineHeight: '14px', textAlign: 'center' }}
                >
                    {isMe ? 'owe' : 'owes'} {-balls} {balls === -1 ? 'ball' : 'balls'}
                </Typography>
            ) : (
                <Box aria-hidden sx={{ display: 'flex', gap: 0.6, height: 14 }}>
                    {Array.from({ length: weight }, (_, i) => (
                        <Box
                            key={i}
                            sx={{
                                flex: 1,
                                border: 1,
                                borderColor: i < balls ? main : 'divider',
                                borderRadius: 1,
                                bgcolor: i < balls ? main : 'background.raised',
                            }}
                        />
                    ))}
                </Box>
            )}

            <Box sx={{ display: 'grid', gridTemplateColumns: '88px minmax(0, 1fr)', gap: 1.5 }}>
                <ButtonBase
                    aria-label={`One ball less for ${who}`}
                    disabled={balls <= MIN_BALLS}
                    sx={{
                        ...bigButtonSx,
                        border: 2,
                        borderColor: 'divider',
                        bgcolor: 'background.paper',
                        fontSize: '1.4rem',
                    }}
                    onClick={() => onChange(balls - 1)}
                >
                    −1
                </ButtonBase>
                <ButtonBase
                    aria-label={`One ball more for ${who}`}
                    disabled={balls >= weight}
                    sx={{
                        ...bigButtonSx,
                        gap: 1,
                        bgcolor: main,
                        color: `${color}.contrastText`,
                        fontSize: '1.6rem',
                    }}
                    onClick={() => onChange(balls + 1)}
                >
                    <AddIcon sx={{ fontSize: 30, strokeWidth: 3 }} />
                    Ball
                </ButtonBase>
            </Box>
        </Box>
    )
}

const bigButtonSx = {
    height: 'clamp(56px, 9dvh, 76px)',
    borderRadius: 4.5,
    fontFamily: (t: { typography: { h1: { fontFamily?: string } } }) => t.typography.h1.fontFamily,
    fontWeight: 800,
    textTransform: 'uppercase',
    touchAction: 'manipulation',
    '&:active': { transform: 'scale(0.97)' },
    '&.Mui-disabled': { opacity: 0.3 },
} as const

interface ScoreboardProps {
    game: GameScore
    /** The player's own first */
    weights: [number, number]
    wins: [number, number]
    race: number
    opponent: string
    flipped: boolean
    /** Shown between the two halves */
    note?: string
    onChange: (game: GameScore, who: 'you' | 'them') => void
}

/** Both players' ball counts, big enough to use at the table. */
export const Scoreboard: React.FC<ScoreboardProps> = ({
    game,
    weights,
    wins,
    race,
    opponent,
    flipped,
    note,
    onChange,
}) => (
    <Box
        sx={{
            position: 'relative',
            display: 'flex',
            flexGrow: 1,
            flexDirection: 'column',
            [SHORT]: { flexDirection: 'row' },
        }}
    >
        <Half
            balls={game.player2Score}
            color="info"
            flipped={flipped}
            name={opponent}
            race={race}
            weight={weights[1]}
            wins={wins[1]}
            onChange={(player2Score) => onChange({ ...game, player2Score }, 'them')}
        />
        <Box sx={{ flexShrink: 0, border: 1, borderColor: 'divider' }} />
        <Half
            balls={game.player1Score}
            color="primary"
            name="You"
            race={race}
            weight={weights[0]}
            wins={wins[0]}
            onChange={(player1Score) => onChange({ ...game, player1Score }, 'you')}
        />
        {note && (
            <Typography
                sx={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    maxWidth: 'calc(100% - 24px)',
                    px: 1.75,
                    py: 0.5,
                    borderRadius: 99,
                    bgcolor: 'text.primary',
                    color: 'background.default',
                    fontWeight: 700,
                    textAlign: 'center',
                    whiteSpace: 'nowrap',
                    transform: 'translate(-50%, -50%)',
                    pointerEvents: 'none',
                }}
                variant="body2"
            >
                {note}
            </Typography>
        )}
    </Box>
)
