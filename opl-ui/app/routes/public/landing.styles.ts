import { Button, Link } from '@mui/material'
import { styled, type Theme } from '@mui/material/styles'

/** The width of the page's content */
const wrap = (theme: Theme) => ({
    width: '100%',
    maxWidth: 1120,
    margin: '0 auto',
    padding: theme.spacing(0, 2),
    [theme.breakpoints.up('md')]: { padding: theme.spacing(0, 4) },
})

/** For big text, so a long word can't make the page wider than a phone */
const bigText = {
    margin: 0,
    overflowWrap: 'anywhere',
    textWrap: 'balance',
} as const

export const Hero = styled('div')(({ theme }) => [
    wrap(theme),
    {
        [theme.breakpoints.up('md')]: {
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.1fr)',
            gap: theme.spacing(4),
            alignItems: 'start',
            paddingTop: theme.spacing(5),
        },
    },
])

/** Above the text on a phone, and to the right of it on a desktop */
export const HeroArt = styled('div')({ order: 2 })

/** Overlaps the bottom of the table on a phone, where the table fades out */
export const HeroText = styled('div')(({ theme }) => ({
    position: 'relative',
    marginTop: 'max(-30%, -156px)',
    [theme.breakpoints.up('md')]: { marginTop: 0 },
}))

export const HeroTitle = styled('h1')(({ theme }) => ({
    ...theme.typography.h1,
    ...bigText,
    margin: theme.spacing(1.5, 0, 1.75),
    fontSize: 'clamp(3.3rem, 17.5vw, 5rem)',
    lineHeight: 0.86,
    [theme.breakpoints.up('md')]: { marginTop: 0, fontSize: 'min(6.2rem, 8.5vw)' },
}))

/** Keeps a hyphenated name on one line where it fits */
export const Unbroken = styled('span')({
    display: 'inline-block',
    maxWidth: '100%',
})

export const HeroLead = styled('p')(({ theme }) => ({
    ...theme.typography.body1,
    maxWidth: '44ch',
    margin: theme.spacing(0, 0, 2.25),
    fontSize: '1.2rem',
    lineHeight: 1.45,
}))

/** The page's main button, as wide as a phone */
export const MainButton = styled(Button)(({ theme }) => ({
    width: '100%',
    [theme.breakpoints.up('md')]: {
        width: 'auto',
        paddingLeft: theme.spacing(5.5),
        paddingRight: theme.spacing(5.5),
    },
})) as typeof Button

/** Takes the main button's place while sign-ups are closed */
export const ClosedNote = styled('p')(({ theme }) => ({
    ...theme.typography.body1,
    margin: 0,
    padding: theme.spacing(3),
    borderRadius: 20,
    backgroundColor: theme.palette.background.raised,
    color: theme.palette.text.secondary,
    fontSize: '1.2rem',
    fontWeight: 700,
    textAlign: 'center',
    [theme.breakpoints.up('md')]: { display: 'inline-block' },
}))

export const Section = styled('section')(({ theme }) => [
    wrap(theme),
    {
        paddingTop: theme.spacing(6.5),
        [theme.breakpoints.up('md')]: { paddingTop: theme.spacing(11) },
    },
])

export const SectionTitle = styled('h2')(({ theme }) => ({
    ...theme.typography.h2,
    ...bigText,
    fontSize: 'clamp(2.5rem, 11vw, 4rem)',
    lineHeight: 0.92,
    [theme.breakpoints.up('md')]: { fontSize: '4rem' },
}))

export const SectionText = styled('p')(({ theme }) => ({
    ...theme.typography.body1,
    maxWidth: '58ch',
    margin: theme.spacing(1.75, 0, 0),
    fontSize: '1.15rem',
}))

/** One above the other on a phone, and in two rows on a desktop */
export const Facts = styled('dl')(({ theme }) => ({
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    columnGap: theme.spacing(4),
    margin: 0,
    [theme.breakpoints.up('md')]: {
        gridTemplateColumns: 'repeat(6, 1fr)',
        rowGap: theme.spacing(5),
    },
}))

export const Fact = styled('div')(({ theme }) => ({
    padding: theme.spacing(2.75, 0),
    borderTop: `2px solid ${theme.palette.divider}`,
    '&:first-of-type': { borderTopWidth: 0 },
    [theme.breakpoints.up('md')]: {
        gridColumn: 'span 3',
        padding: theme.spacing(2.25, 0, 0),
        '&:first-of-type': { borderTopWidth: 2 },
        // Three in the first row, and two in the second
        '&:nth-of-type(-n + 3)': { gridColumn: 'span 2' },
    },
}))

export const FactLabel = styled('dt')(({ theme }) => ({
    ...theme.typography.body1,
    color: theme.palette.text.secondary,
    fontWeight: 600,
}))

export const FactDetails = styled('dd')({ margin: 0 })

export const FactValue = styled('p')(({ theme }) => ({
    ...theme.typography.h2,
    ...bigText,
    margin: theme.spacing(0.5, 0, 1.25),
    fontSize: 'clamp(2.9rem, 14vw, 4rem)',
    lineHeight: 0.92,
    [theme.breakpoints.up('md')]: { fontSize: '3.5rem' },
}))

export const FactText = styled('p')(({ theme }) => ({
    ...theme.typography.body1,
    maxWidth: '50ch',
    margin: 0,
    color: theme.palette.text.secondary,
    '& + &': { marginTop: theme.spacing(1.25) },
}))

/** On a desktop, the text is on the left in two parts, beside the example */
export const RatingSection = styled(Section)(({ theme }) => ({
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    columnGap: theme.spacing(6),
    [theme.breakpoints.up('md')]: {
        gridTemplateColumns: '1fr 1.25fr',
        gridTemplateRows: '1fr 1fr',
    },
}))

export const RatingIntro = styled('div')({ alignSelf: 'end' })

export const RatingExample = styled('div')(({ theme }) => ({
    alignSelf: 'center',
    margin: theme.spacing(3, 0),
    [theme.breakpoints.up('md')]: { gridColumn: 2, gridRow: '1 / 3', margin: 0 },
}))

export const RatingDetails = styled('div')({ gridColumn: 1 })

export const RulesLink = styled(Link)(({ theme }) => ({
    display: 'inline-flex',
    alignItems: 'center',
    minHeight: 48,
    marginTop: theme.spacing(1),
    fontWeight: 700,
})) as typeof Link

export const Steps = styled('ol')(({ theme }) => ({
    display: 'grid',
    gap: theme.spacing(2.75),
    margin: theme.spacing(3, 0, 0),
    padding: 0,
    listStyle: 'none',
    [theme.breakpoints.up('md')]: {
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: theme.spacing(4),
    },
}))

/** The number is beside the text on a phone, and above it on a desktop */
export const Step = styled('li')(({ theme }) => ({
    display: 'flex',
    gap: theme.spacing(1.5),
    [theme.breakpoints.up('md')]: { display: 'block' },
}))

export const StepNumber = styled('span')(({ theme }) => ({
    ...theme.typography.h2,
    display: 'block',
    flexShrink: 0,
    width: 40,
    color: theme.palette.text.secondary,
    fontSize: '3.4rem',
    lineHeight: 0.85,
    [theme.breakpoints.up('md')]: { marginBottom: theme.spacing(1.25) },
}))

export const QuestionsSection = styled(Section)(({ theme }) => ({
    display: 'grid',
    gap: theme.spacing(2.25),
    alignItems: 'end',
    paddingBottom: theme.spacing(7),
    [theme.breakpoints.up('md')]: {
        gridTemplateColumns: '1fr auto',
        paddingBottom: theme.spacing(12),
    },
}))

/** Stays at the bottom of a phone while there's no other join button on the screen */
export const JoinBar = styled('div')<{ shown: boolean }>(({ theme, shown }) => ({
    position: 'fixed',
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: theme.zIndex.appBar,
    padding: theme.spacing(1.25, 2, 0),
    paddingBottom: 'max(12px, env(safe-area-inset-bottom))',
    borderTop: `1px solid ${theme.palette.divider}`,
    backgroundColor: theme.palette.background.nav,
    transform: shown ? 'none' : 'translateY(110%)',
    visibility: shown ? 'visible' : 'hidden',
    transition: 'transform .2s, visibility .2s',
    '& .MuiButton-root': { minHeight: 62, fontSize: '1.4rem' },
    [theme.breakpoints.up('md')]: { display: 'none' },
}))
