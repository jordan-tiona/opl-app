import { styled } from '@mui/material/styles'

/** Each player's color, or a warning's for a game nobody has won */
export type Tone = 'primary' | 'info' | 'warning'

export const GameItems = styled('ol')(({ theme }) => ({
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(1),
    margin: 0,
    padding: 0,
    listStyle: 'none',
}))

export const GameItem = styled('li')(({ theme }) => ({
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1.5),
    minHeight: 62,
    padding: theme.spacing(0.75, 0.75, 0.75, 1.75),
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: 14,
    backgroundColor: theme.palette.background.raised,
}))

export const GameNumber = styled('span')(({ theme }) => ({
    ...theme.typography.h6,
    minWidth: 14,
    color: theme.palette.text.secondary,
}))

export const GameSummary = styled('div')({
    flexGrow: 1,
    minWidth: 0,
})

export const GameResult = styled('p')<{ tone: Tone }>(({ theme, tone }) => ({
    ...theme.typography.body1,
    margin: 0,
    color: theme.palette[tone].main,
    fontWeight: 700,
}))

export const GameBalls = styled('p')(({ theme }) => ({
    ...theme.typography.body2,
    margin: 0,
    color: theme.palette.text.secondary,
}))

export const FinalScores = styled('div')(({ theme }) => ({
    display: 'flex',
    justifyContent: 'center',
    gap: theme.spacing(3.5),
    textAlign: 'center',
}))

/** One player's number, with their name under it */
export const PlayerScore = styled('div')<{ tone: Tone }>(({ theme, tone }) => ({
    minWidth: 0,
    color: theme.palette[tone].main,
}))

export const ScoreNumber = styled('p')(({ theme }) => ({
    ...theme.typography.h1,
    margin: 0,
    fontSize: '3.4rem',
}))

export const ScoreName = styled('p')(({ theme }) => ({
    ...theme.typography.h6,
    margin: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
}))
