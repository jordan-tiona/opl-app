import { ChevronRight as ChevronRightIcon, Sms as SmsIcon } from '@mui/icons-material'
import { Box, Button, Link, Typography } from '@mui/material'
import { useRef } from 'react'
import { Link as RouterLink } from 'react-router'

import { HeroTable, JOIN_HEADING_ID, JoinSection, WeightSlider } from '~/components/landing'
import {
    appHome,
    BCA_RULES_URL,
    JOIN_OPEN,
    LEAGUE_PHONE,
    LEAGUE_SMS,
    useAuth,
    useOnScreen,
} from '~/lib'

const FACTS: { label: string; value: string; text: React.ReactNode[] }[] = [
    {
        label: 'When',
        value: 'Any day you like',
        text: [
            "One match a week, Monday to Sunday. There's no league night: you and your opponent pick the day.",
        ],
    },
    {
        label: 'Where',
        value: 'Any table in town',
        text: ['Play at a cheap hall or go downtown. You and your opponent decide, by messaging in the app.'],
    },
    {
        label: 'Cost',
        value: '$10 a match',
        text: [
            'Each player pays by Cash App, Venmo or Zelle after the match. Nearly all of it goes into the prize pool. About $50 a session pays for hosting the app.',
            'Table time is separate. The two of you cover it, so what you spend depends on where you play.',
        ],
    },
    {
        label: 'Match',
        value: 'Race to three',
        text: [
            <>
                First to win three games, under{' '}
                <Link href={BCA_RULES_URL} rel="noopener noreferrer" target="_blank">
                    BCA one-pocket rules
                </Link>
                .
            </>,
        ],
    },
    {
        label: 'End of session',
        value: 'Top four tournament',
        text: [
            'The top four in each division, depending on turnout, play double elimination for the prize pool.',
        ],
    },
]

const STEPS = [
    {
        title: "See who you're playing",
        text: 'Your schedule is in the app, all against players in your division.',
    },
    {
        title: 'Pick a day and a table',
        text: 'Message your opponent in the app. No phone numbers needed.',
    },
    {
        title: 'Play, then enter the score',
        text: "You both enter it. When the two scores match, it's confirmed.",
    },
    {
        title: 'Pay your $10',
        text: 'The match counts in the standings once both payments are in.',
    },
]

const wrapSx = { width: '100%', maxWidth: 1120, mx: 'auto', px: { xs: 2, md: 4 } } as const
const sectionSx = { ...wrapSx, pt: { xs: 6.5, md: 11 } } as const

const Heading: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <Typography
        sx={{
            fontSize: { xs: 'clamp(2.5rem, 11vw, 4rem)', md: '4rem' },
            lineHeight: 0.92,
            overflowWrap: 'anywhere',
            textWrap: 'balance',
        }}
        variant="h2"
    >
        {children}
    </Typography>
)

const Text: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <Typography sx={{ mt: 1.75, maxWidth: '58ch', fontSize: '1.15rem' }}>{children}</Typography>
)

const JoinButton: React.FC = () => {
    const handleClick = (e: React.MouseEvent) => {
        const heading = document.getElementById(JOIN_HEADING_ID)
        const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches

        e.preventDefault()
        heading?.closest('section')?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' })
        heading?.focus({ preventScroll: true })
    }

    // The link still goes somewhere before the page's scripts have loaded
    return (
        <Button
            href="/join"
            size="hero"
            sx={{ width: { xs: '100%', md: 'auto' }, px: { md: 5.5 } }}
            variant="contained"
            onClick={handleClick}
        >
            Join the league
        </Button>
    )
}

export const LandingPage: React.FC = () => {
    const { user } = useAuth()
    const heroButtonRef = useRef<HTMLDivElement>(null)
    const joinRef = useRef<HTMLDivElement>(null)
    const heroButtonOnScreen = useOnScreen(heroButtonRef)
    const joinOnScreen = useOnScreen(joinRef)
    const showJoinBar = heroButtonOnScreen === false && joinOnScreen === false

    const renderHeroButton = () => {
        if (user) {
            const { label, path } = appHome(user)

            return (
                <Button
                    component={RouterLink}
                    size="hero"
                    sx={{ width: { xs: '100%', md: 'auto' }, px: { md: 5.5 } }}
                    to={path}
                    variant="contained"
                >
                    {label}
                </Button>
            )
        }

        return JOIN_OPEN ? (
            <JoinButton />
        ) : (
            <Typography
                sx={{
                    display: { md: 'inline-block' },
                    p: 3,
                    borderRadius: '20px',
                    bgcolor: 'background.raised',
                    color: 'text.secondary',
                    fontSize: '1.2rem',
                    fontWeight: 700,
                    textAlign: 'center',
                }}
            >
                Sign-ups are closed right now
            </Typography>
        )
    }

    return (
        <>
            <Box
                sx={{
                    ...wrapSx,
                    display: { md: 'grid' },
                    gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.1fr)',
                    gap: 4,
                    alignItems: 'start',
                    pt: { md: 5 },
                }}
            >
                <Box sx={{ order: 2 }}>
                    <HeroTable />
                </Box>
                <Box sx={{ position: 'relative', mt: { xs: '-38%', md: 0 } }}>
                    <Typography
                        sx={{
                            mt: { xs: 1.5, md: 0 },
                            mb: 1.75,
                            fontSize: {
                                xs: 'clamp(3.3rem, 17.5vw, 5rem)',
                                md: 'min(6.2rem, 8.5vw)',
                            },
                            lineHeight: 0.86,
                            overflowWrap: 'anywhere',
                            textWrap: 'balance',
                        }}
                        variant="h1"
                    >
                        Finally, a{' '}
                        <Box component="span" sx={{ display: 'inline-block', maxWidth: '100%' }}>
                            one-pocket
                        </Box>{' '}
                        league in Colorado Springs
                    </Typography>
                    <Typography sx={{ mb: 2.25, maxWidth: '44ch', fontSize: '1.2rem', lineHeight: 1.45 }}>
                        One match a week, any day you and your opponent like. Every match is a race to
                        three, weighted by rating.
                    </Typography>
                    <div ref={heroButtonRef}>{renderHeroButton()}</div>
                </Box>
            </Box>

            <Box aria-label="When, where and how much" component="section" sx={sectionSx}>
                <Box
                    component="dl"
                    sx={{
                        display: 'grid',
                        gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(6, 1fr)' },
                        columnGap: 4,
                        rowGap: { md: 5 },
                        m: 0,
                    }}
                >
                    {FACTS.map(({ label, value, text }, i) => (
                        <Box
                            key={label}
                            sx={{
                                gridColumn: { md: i < 3 ? 'span 2' : 'span 3' },
                                py: { xs: 2.75, md: 0 },
                                pt: { md: 2.25 },
                                borderTop: '2px solid',
                                borderColor: 'divider',
                                '&:first-of-type': { borderTopWidth: { xs: 0, md: 2 } },
                            }}
                        >
                            <Typography color="text.secondary" component="dt" fontWeight={600}>
                                {label}
                            </Typography>
                            <Box component="dd" sx={{ m: 0 }}>
                                <Typography
                                    component="p"
                                    sx={{
                                        mt: 0.5,
                                        mb: 1.25,
                                        fontSize: { xs: 'clamp(2.9rem, 14vw, 4rem)', md: '3.5rem' },
                                        lineHeight: 0.92,
                                        overflowWrap: 'anywhere',
                                        textWrap: 'balance',
                                    }}
                                    variant="h2"
                                >
                                    {value}
                                </Typography>
                                {text.map((paragraph, j) => (
                                    <Typography
                                        color="text.secondary"
                                        key={j}
                                        sx={{ mt: j > 0 ? 1.25 : 0, maxWidth: '50ch' }}
                                    >
                                        {paragraph}
                                    </Typography>
                                ))}
                            </Box>
                        </Box>
                    ))}
                </Box>
            </Box>

            <Box
                component="section"
                sx={{
                    ...sectionSx,
                    display: 'grid',
                    gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '1fr 1.25fr' },
                    gridTemplateRows: { md: '1fr 1fr' },
                    columnGap: 6,
                }}
            >
                <Box sx={{ alignSelf: 'end' }}>
                    <Heading>The stronger player needs more balls</Heading>
                    <Text>
                        Every player has a rating. The gap between two ratings sets the weight, which is
                        how many balls each player needs to win a game.
                    </Text>
                </Box>
                {/* Edge to edge on a phone */}
                <Box
                    sx={{
                        gridColumn: { md: 2 },
                        gridRow: { md: '1 / 3' },
                        alignSelf: 'center',
                        mx: { xs: -2, md: 0 },
                        my: { xs: 3, md: 0 },
                    }}
                >
                    <WeightSlider />
                </Box>
                <Box sx={{ gridColumn: 1 }}>
                    <Text>
                        Ratings usually start at 600, so two new players start out even at 8–8. After
                        that your rating moves with every game, and it moves most in your first few.
                    </Text>
                    <Link
                        component={RouterLink}
                        sx={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            minHeight: 48,
                            mt: 1,
                            fontWeight: 700,
                        }}
                        to="/about"
                    >
                        See every weight and the full rules
                        <ChevronRightIcon fontSize="small" />
                    </Link>
                </Box>
            </Box>

            <Box component="section" sx={sectionSx}>
                <Heading>How a match week goes</Heading>
                <Box
                    component="ol"
                    sx={{
                        display: 'grid',
                        gridTemplateColumns: { md: 'repeat(4, 1fr)' },
                        gap: { xs: 2.75, md: 4 },
                        mt: 3,
                        mb: 0,
                        p: 0,
                        listStyle: 'none',
                    }}
                >
                    {STEPS.map(({ title, text }, i) => (
                        <Box
                            component="li"
                            key={title}
                            sx={{ display: { xs: 'flex', md: 'block' }, gap: 1.5 }}
                        >
                            <Typography
                                aria-hidden
                                color="text.secondary"
                                component="span"
                                sx={{
                                    display: 'block',
                                    flexShrink: 0,
                                    width: 40,
                                    mb: { md: 1.25 },
                                    fontSize: '3.4rem',
                                    lineHeight: 0.85,
                                }}
                                variant="h2"
                            >
                                {i + 1}
                            </Typography>
                            <div>
                                <Typography component="h3" variant="h6">
                                    {title}
                                </Typography>
                                <Typography color="text.secondary">{text}</Typography>
                            </div>
                        </Box>
                    ))}
                </Box>
            </Box>

            <Box
                component="section"
                sx={{
                    ...sectionSx,
                    display: 'grid',
                    gridTemplateColumns: { md: '1fr auto' },
                    gap: 2.25,
                    alignItems: 'end',
                    pb: { xs: 7, md: 12 },
                }}
            >
                <div>
                    <Heading>Questions?</Heading>
                    <Text>Text or call the league{!user && JOIN_OPEN && ' before you sign up'}.</Text>
                </div>
                <Button href={LEAGUE_SMS} size="large" startIcon={<SmsIcon />} variant="outlined">
                    {LEAGUE_PHONE}
                </Button>
            </Box>

            {!user && (
                <div ref={joinRef}>
                    <JoinSection />
                </div>
            )}

            {!user && JOIN_OPEN && (
                <Box
                    sx={{
                        display: { md: 'none' },
                        position: 'fixed',
                        right: 0,
                        bottom: 0,
                        left: 0,
                        zIndex: 'appBar',
                        px: 2,
                        pt: 1.25,
                        pb: 'max(12px, env(safe-area-inset-bottom))',
                        bgcolor: 'background.nav',
                        borderTop: 1,
                        borderColor: 'divider',
                        transform: showJoinBar ? 'none' : 'translateY(110%)',
                        visibility: showJoinBar ? 'visible' : 'hidden',
                        transition: 'transform .2s, visibility .2s',
                        '& .MuiButton-root': { minHeight: 62, fontSize: '1.4rem' },
                    }}
                >
                    <JoinButton />
                </Box>
            )}
        </>
    )
}

export default LandingPage
