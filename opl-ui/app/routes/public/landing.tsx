import { Button, Link, Typography } from '@mui/material'
import { useRef } from 'react'
import { Link as RouterLink } from 'react-router'

import { ChatIcon, ChevronRightIcon } from '~/components/icons'
import { ExampleMatch, HeroTable, JOIN_HEADING_ID, JoinSection } from '~/components/landing'
import {
    appHome,
    BCA_RULES_URL,
    JOIN_OPEN,
    LEAGUE_PHONE,
    LEAGUE_SMS,
    useAuth,
    useOnScreen,
} from '~/lib'

import {
    ClosedNote,
    Fact,
    FactDetails,
    FactLabel,
    Facts,
    FactText,
    FactValue,
    Hero,
    HeroArt,
    HeroLead,
    HeroText,
    HeroTitle,
    JoinBar,
    MainButton,
    QuestionsSection,
    RatingDetails,
    RatingExample,
    RatingIntro,
    RatingSection,
    RulesLink,
    Section,
    SectionText,
    SectionTitle,
    Step,
    StepNumber,
    Steps,
    Unbroken,
} from './landing.styles'

const FACTS: { label: string; value: string; text: React.ReactNode[] }[] = [
    {
        label: 'When',
        value: 'Any day you like',
        text: [
            "Flexible scheduling, work out an agreed time with your opponent for that week. No scheduled league night, so you can fit your matches into your busy life.",
        ],
    },
    {
        label: 'Where',
        value: 'Any table in town',
        text: ['Play at a cheap hall, go downtown, or play on your own table. It\'s up to you and your opponent. You can chat with your opponent right from the app.'],
    },
    {
        label: 'Cost',
        value: '$10 a match',
        text: [
            'Weekly dues are $10 for each match, paid via Cash App, Venmo, or Zelle. Nearly all dues go into the prize pool. A small portion is used to pay for hosting.',
            'New players pay $20 up front to join, which covers dues for their final two matches of the session.',
            'Table time is separate and covered by the players.',
        ],
    },
    {
        label: 'Match',
        value: 'Race to three',
        text: [
            <>
                A rated, weighted, race to three, under{' '}
                <Link href={BCA_RULES_URL} rel="noopener noreferrer" target="_blank">
                    BCA one-pocket rules
                </Link>
                .
            </>,
        ],
    },
    {
        label: 'End of session',
        value: 'Tournament',
        text: [
            'The top players of each session are invited to a tournament at the end of the session with a massive prize pool.',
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
        text: "Message your opponent in the app by Wednesday, no phone numbers needed. If they don't answer or show up, you can get a bye.",
    },
    {
        title: 'Play, then enter the score',
        text: "You can score your games right in the app. It's final once you both agree on it.",
    },
    {
        title: 'Pay your $10',
        text: 'The match counts in the standings once both payments are in.',
    },
]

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
        <MainButton href="/join" size="hero" variant="contained" onClick={handleClick}>
            Join the league
        </MainButton>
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
                <MainButton component={RouterLink} size="hero" to={path} variant="contained">
                    {label}
                </MainButton>
            )
        }

        return JOIN_OPEN ? <JoinButton /> : <ClosedNote>Sign-ups are closed right now</ClosedNote>
    }

    return (
        <>
            <Hero>
                <HeroArt>
                    <HeroTable />
                </HeroArt>
                <HeroText>
                    <HeroTitle>
                        Colorado Springs <Unbroken>One-Pocket</Unbroken> League
                    </HeroTitle>
                    <HeroLead>
                        Weekly, rated, handicapped race to three with a flexible schedule and the potential to win hundreds.
                    </HeroLead>
                    <div ref={heroButtonRef}>{renderHeroButton()}</div>
                </HeroText>
            </Hero>

            <Section aria-label="When, where and how much">
                <Facts>
                    {FACTS.map(({ label, value, text }) => (
                        <Fact key={label}>
                            <FactLabel>{label}</FactLabel>
                            <FactDetails>
                                <FactValue>{value}</FactValue>
                                {text.map((paragraph, i) => (
                                    <FactText key={i}>{paragraph}</FactText>
                                ))}
                            </FactDetails>
                        </Fact>
                    ))}
                </Facts>
            </Section>

            <RatingSection>
                <RatingIntro>
                    <SectionTitle>Custom Rating and Handicap System</SectionTitle>
                    <SectionText>
                        Every player has a rating. Weights for matches, including the end of session tournament,
                        are determined by the difference between the two players' ratings.
                    </SectionText>
                </RatingIntro>
                <RatingExample>
                    <ExampleMatch />
                </RatingExample>
                <RatingDetails>
                    <SectionText>
                        Ratings usually start at 600 and change with each game. The bigger the win, the more ratings change.
                        New player ratings move more, so ratings settle quickly.
                    </SectionText>
                    <RulesLink component={RouterLink} to="/about">
                        See every weight and the full rules
                        <ChevronRightIcon fontSize="small" />
                    </RulesLink>
                </RatingDetails>
            </RatingSection>

            <Section>
                <SectionTitle>How a match week goes</SectionTitle>
                <Steps>
                    {STEPS.map(({ title, text }, i) => (
                        <Step key={title}>
                            <StepNumber aria-hidden>{i + 1}</StepNumber>
                            <div>
                                <Typography component="h3" variant="h6">
                                    {title}
                                </Typography>
                                <Typography color="text.secondary">{text}</Typography>
                            </div>
                        </Step>
                    ))}
                </Steps>
            </Section>

            <QuestionsSection>
                <div>
                    <SectionTitle>Questions?</SectionTitle>
                    <SectionText>
                        Text or call the league{!user && JOIN_OPEN && ' before you sign up'}.
                    </SectionText>
                </div>
                <Button href={LEAGUE_SMS} size="large" startIcon={<ChatIcon />} variant="outlined">
                    {LEAGUE_PHONE}
                </Button>
            </QuestionsSection>

            {!user && (
                <div ref={joinRef}>
                    <JoinSection />
                </div>
            )}

            {!user && JOIN_OPEN && (
                <JoinBar shown={showJoinBar}>
                    <JoinButton />
                </JoinBar>
            )}
        </>
    )
}

export default LandingPage
