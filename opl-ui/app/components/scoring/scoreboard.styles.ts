import { ButtonBase } from '@mui/material'
import { styled } from '@mui/material/styles'

/** Where a phone on its side is too short for one half above the other */
const SHORT = '@media (orientation: landscape) and (max-height: 560px)'

/** Each half's color */
export type Accent = 'primary' | 'info'

/** The whole screen on a phone, over the tabs. On a desktop, about a phone's size in the middle. */
export const Frame = styled('div')(({ theme }) => ({
    position: 'fixed',
    inset: 0,
    // Above the tabs, and below anything that opens
    zIndex: theme.zIndex.modal - 1,
    display: 'flex',
    flexDirection: 'column',
    margin: '0 auto',
    overflow: 'hidden auto',
    overscrollBehavior: 'none',
    backgroundColor: theme.palette.background.default,
    [theme.breakpoints.up('md')]: {
        position: 'static',
        width: 440,
        height: 'min(820px, calc(100dvh - 48px))',
        border: `1px solid ${theme.palette.divider}`,
        borderRadius: 26,
    },
}))

export const HeaderBar = styled('header')(({ theme }) => ({
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(0.75),
    flexShrink: 0,
    padding: theme.spacing(1, 1.25),
    paddingTop: 'max(8px, env(safe-area-inset-top))',
    borderBottom: `1px solid ${theme.palette.divider}`,
}))

export const HeaderText = styled('div')({
    flexGrow: 1,
    minWidth: 0,
    textAlign: 'center',
})

export const Title = styled('h1')(({ theme }) => ({
    ...theme.typography.h5,
    margin: 0,
    overflow: 'hidden',
    fontSize: 'clamp(1.1rem, 5.6vw, 1.35rem)',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
}))

export const Subtitle = styled('p')(({ theme }) => ({
    ...theme.typography.body2,
    margin: 0,
    color: theme.palette.text.secondary,
    lineHeight: 1.2,
}))

/** Both halves, one above the other or side by side */
export const Board = styled('div')({
    position: 'relative',
    display: 'flex',
    flexGrow: 1,
    flexDirection: 'column',
    [SHORT]: { flexDirection: 'row' },
})

/** The line between the halves, whichever way it runs */
export const CenterLine = styled('div')(({ theme }) => ({
    flexShrink: 0,
    border: `1px solid ${theme.palette.divider}`,
}))

/** Lies over the line between the halves */
export const CenterNote = styled('p')(({ theme }) => ({
    ...theme.typography.body2,
    position: 'absolute',
    top: '50%',
    left: '50%',
    maxWidth: 'calc(100% - 24px)',
    margin: 0,
    padding: theme.spacing(0.5, 1.75),
    borderRadius: 99,
    backgroundColor: theme.palette.text.primary,
    color: theme.palette.background.default,
    fontWeight: 700,
    textAlign: 'center',
    whiteSpace: 'nowrap',
    transform: 'translate(-50%, -50%)',
    pointerEvents: 'none',
}))

/** One player's half. Everything in it gets the player's color from --accent. */
export const HalfPanel = styled('section')<{ accent: Accent; flipped: boolean }>(
    ({ theme, accent, flipped }) => ({
        '--accent': theme.palette[accent].main,
        '--on-accent': theme.palette[accent].contrastText,
        position: 'relative',
        display: 'flex',
        flex: '1 0 0',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: theme.spacing(1),
        minWidth: 0,
        padding: theme.spacing(1.5, 2, 2),
        transform: flipped ? 'rotate(180deg)' : undefined,
        transition: 'transform 0.25s',
        // The colored bar at the edge of the screen
        '&::before': {
            content: '""',
            position: 'absolute',
            left: 0,
            top: 14,
            bottom: 14,
            width: 5,
            borderRadius: '0 4px 4px 0',
            backgroundColor: 'var(--accent)',
        },
    }),
)

export const PlayerRow = styled('div')(({ theme }) => ({
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1.25),
}))

export const PlayerName = styled('h2')(({ theme }) => ({
    ...theme.typography.h4,
    margin: 0,
    overflow: 'hidden',
    color: 'var(--accent)',
    fontSize: '1.6rem',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
}))

/** Next to the name of the player who breaks this game */
export const CueBall = styled('div')({
    flexShrink: 0,
    width: 22,
    height: 22,
    borderRadius: '50%',
    // Lit from the top left, like a ball on a table
    background: 'radial-gradient(circle at 35% 30%, #ffffff 25%, #e6e2d6 60%, #a9a595 100%)',
})

export const PlayerWeight = styled('p')(({ theme }) => ({
    ...theme.typography.body1,
    flexShrink: 0,
    margin: 0,
    color: theme.palette.text.secondary,
}))

export const GamesWon = styled('div')(({ theme }) => ({
    display: 'flex',
    flexShrink: 0,
    gap: theme.spacing(0.75),
    marginLeft: 'auto',
}))

export const GameDot = styled('div')<{ filled: boolean }>(({ theme, filled }) => ({
    width: 14,
    height: 14,
    border: `2px solid ${filled ? 'var(--accent)' : theme.palette.text.secondary}`,
    borderRadius: '50%',
    backgroundColor: filled ? 'var(--accent)' : undefined,
}))

export const BallCount = styled('div')(({ theme }) => ({
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: theme.spacing(1.25),
    fontVariantNumeric: 'tabular-nums',
}))

export const BallsMade = styled('span')<{ owed: boolean }>(({ theme, owed }) => ({
    ...theme.typography.h1,
    color: owed ? theme.palette.error.main : theme.palette.text.primary,
    fontSize: 'clamp(64px, 17dvh, 150px)',
    lineHeight: 0.85,
    [SHORT]: { fontSize: '25dvh' },
}))

export const BallsNeeded = styled('span')(({ theme }) => ({
    ...theme.typography.h3,
    color: theme.palette.text.secondary,
    fontWeight: 600,
}))

/** One segment for each ball the player needs */
export const BallMeter = styled('div')(({ theme }) => ({
    display: 'flex',
    gap: theme.spacing(0.6),
    height: 14,
}))

export const BallSegment = styled('div')<{ filled: boolean }>(({ theme, filled }) => ({
    flex: 1,
    border: `1px solid ${filled ? 'var(--accent)' : theme.palette.divider}`,
    borderRadius: 4,
    backgroundColor: filled ? 'var(--accent)' : theme.palette.background.raised,
}))

/** Takes the meter's place, at the same height, so nothing moves */
export const BallsOwed = styled('p')(({ theme }) => ({
    ...theme.typography.body1,
    height: 14,
    margin: 0,
    color: theme.palette.error.main,
    fontWeight: 700,
    lineHeight: '14px',
    textAlign: 'center',
}))

export const BallButtons = styled('div')(({ theme }) => ({
    display: 'grid',
    gridTemplateColumns: '88px minmax(0, 1fr)',
    gap: theme.spacing(1.5),
}))

const BigButton = styled(ButtonBase)(({ theme }) => ({
    height: 'clamp(56px, 9dvh, 76px)',
    borderRadius: 18,
    fontFamily: theme.typography.h1.fontFamily,
    fontWeight: 800,
    textTransform: 'uppercase',
    touchAction: 'manipulation',
    '&:active': { transform: 'scale(0.97)' },
    '&.Mui-disabled': { opacity: 0.3 },
}))

export const RemoveBallButton = styled(BigButton)(({ theme }) => ({
    border: `2px solid ${theme.palette.divider}`,
    backgroundColor: theme.palette.background.paper,
    fontSize: '1.4rem',
}))

export const AddBallButton = styled(BigButton)(({ theme }) => ({
    gap: theme.spacing(1),
    backgroundColor: 'var(--accent)',
    color: 'var(--on-accent)',
    fontSize: '1.6rem',
}))
