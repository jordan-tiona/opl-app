import { Box, Container, Divider, Link, Typography } from '@mui/material'
import type React from 'react'
import { useEffect } from 'react'
import { Link as RouterLink } from 'react-router'

import { LEAGUE_PHONE, LEAGUE_SMS, markHelpSeen, pageMeta } from '~/lib'

import type { Route } from './+types/help'

export const meta: Route.MetaFunction = () => pageMeta('Help')

const SECTIONS = [
    { id: 'signing-in', title: 'Signing In' },
    { id: 'home', title: 'Your Home Page' },
    { id: 'setting-up', title: 'Setting Up Your Match' },
    { id: 'scores', title: 'Entering Your Score' },
    { id: 'dues', title: 'Paying Dues' },
    { id: 'emails', title: 'Emails' },
    { id: 'questions', title: 'Still Stuck?' },
]

const Section: React.FC<{ id: string; children: React.ReactNode }> = ({ id, children }) => (
    <Box component="section" id={id} sx={{ scrollMarginTop: 16 }}>
        <Typography gutterBottom component="h2" variant="h5">
            {SECTIONS.find((s) => s.id === id)?.title}
        </Typography>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>{children}</Box>
    </Box>
)

const Text: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <Typography color="text.secondary" variant="body1">
        {children}
    </Typography>
)

/** A phone screenshot, shown at the size it was taken (twice the pixels, for sharp screens) */
const Screenshot: React.FC<{ src: string; alt: string; width: number; height: number }> = ({
    src,
    alt,
    width,
    height,
}) => (
    <Box
        alt={alt}
        component="img"
        height={height / 2}
        loading="lazy"
        src={`/img/help/${src}.webp`}
        sx={{
            display: 'block',
            mx: 'auto',
            width: '100%',
            maxWidth: width / 2,
            height: 'auto',
            borderRadius: 2,
            border: 1,
            borderColor: 'divider',
        }}
        width={width / 2}
    />
)

const TextUs: React.FC = () => <Link href={LEAGUE_SMS}>{LEAGUE_PHONE}</Link>

export const HelpPage: React.FC = () => {
    // Once a player has been here, their home page stops pointing them to it
    useEffect(markHelpSeen, [])

    return (
        <Container maxWidth="md" sx={{ py: { xs: 4, md: 6 } }}>
            <Typography
                gutterBottom
                component="h1"
                sx={{ fontSize: { xs: '1.75rem', md: '2.5rem' } }}
                variant="h3"
            >
                How to Use the App
            </Typography>
            <Text>
                How the app works, from signing in to paying dues. League rules and weights are on{' '}
                <Link component={RouterLink} to="/about">
                    About CSOPL
                </Link>
                .
            </Text>
            <Box
                component="nav"
                sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 0.5, mt: 2 }}
            >
                {SECTIONS.map((s) => (
                    <Link href={`#${s.id}`} key={s.id}>
                        {s.title}
                    </Link>
                ))}
            </Box>
            <Divider sx={{ my: 4 }} />

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <Section id="signing-in">
                    <Text>
                        Tap <strong>Player Sign In</strong> and choose the Google account for the email you
                        signed up with. You'll stay signed in on that device for 30 days.
                    </Text>
                    <Text>
                        If it can't find your account, you probably picked a different Google
                        account. Try again with the right one, or text <TextUs />.
                    </Text>
                    <Text>
                        Google blocks sign-in inside the Facebook and Instagram apps. If you opened
                        the link there, open it in Chrome or Safari instead.
                    </Text>
                </Section>

                <Section id="home">
                    <Text>
                        <strong>Home</strong> opens on this week's match, with a button for the next
                        thing to do. Dues or a score left over from an earlier week show above it.
                    </Text>
                    <Text>
                        Below that are your place in the standings, your last matches and the ones
                        coming up. <strong>See All</strong> opens the full lists, where you can tap a
                        match you've played for the game-by-game score. Tap your rating to see how it
                        has changed.
                    </Text>
                    <Text>
                        In every list, a pair of numbers like{' '}
                        <Box component="strong" sx={{ color: 'primary.main' }}>
                            7
                        </Box>
                        :
                        <Box component="strong" sx={{ color: 'info.main' }}>
                            8
                        </Box>{' '}
                        is the weight: how many balls you need to win a game, then your opponent.
                    </Text>
                </Section>

                <Section id="setting-up">
                    <Text>
                        Each match belongs to a week, Monday to Sunday. Play it any time that week,
                        wherever you both agree.
                    </Text>
                    <Text>
                        Tap <strong>Message</strong> to chat with your opponent, no phone numbers
                        needed. The chat opens the week before your match and closes when the match
                        week ends, unless your scores don&apos;t match yet. A red label counts the messages you haven't read. League admins can read these
                        chats.
                    </Text>
                    <Screenshot
                        alt="A chat between two players setting up their match"
                        height={1040}
                        src="chat"
                        width={780}
                    />
                </Section>

                <Section id="scores">
                    <Text>
                        On match day, tap <strong>Start Scoring</strong> and keep score at the table:{' '}
                        <strong>+ Ball</strong> for each ball made, and <strong>−1</strong> for a foul,
                        which can take you below zero. The game ends when someone reaches their
                        number. <strong>Undo</strong> takes back the last ball, and{' '}
                        <strong>Flip</strong> turns your opponent's side around, for when they're across
                        the table.
                    </Text>
                    <Text>
                        You can also put it all in after you play. Tap <strong>Games</strong> to fix a
                        game or leave for now, since what you've entered stays on your phone. When
                        someone wins the match, check the games and tap <strong>Send Score</strong>.
                    </Text>
                    <Screenshot
                        alt="Keeping score at the table"
                        height={1990}
                        src="score"
                        width={780}
                    />
                    <Text>
                        You and your opponent each enter the score separately, by the end of the
                        match week. If they agree, the score is confirmed. If not, you'll both see
                        the two versions side by side, and whoever got it wrong taps{' '}
                        <strong>Fix My Score</strong>. After a day without a fix, the admin
                        settles it.
                    </Text>
                </Section>

                <Section id="dues">
                    <Text>
                        Once the score is confirmed, tap <strong>Pay Dues</strong> and pick Cash
                        App, Venmo or Zelle. Pay with the button or the QR code, then tap{' '}
                        <strong>I've Paid</strong> so the admin knows to look for it.
                    </Text>
                    <Screenshot
                        alt="Paying dues by Cash App, Venmo or Zelle"
                        height={1292}
                        src="pay-dues"
                        width={652}
                    />
                    <Text>
                        The match says it's waiting for the admin until they confirm. After
                        that, tap the match in your list of played matches and then{' '}
                        <strong>See Receipt</strong>. The match counts once both players' dues are
                        confirmed.
                    </Text>
                    <Screenshot
                        alt="A receipt for paid dues"
                        height={788}
                        src="receipt"
                        width={652}
                    />
                </Section>

                <Section id="emails">
                    <Text>The league sends two kinds of email:</Text>
                    <Box component="ul" sx={{ m: 0, pl: 3, color: 'text.secondary' }}>
                        <li>
                            <strong>Match reminders:</strong> your upcoming match.
                        </li>
                        <li>
                            <strong>Email notifications:</strong> unread messages from your
                            opponent, scores that don't match, and league announcements.
                        </li>
                    </Box>
                    <Text>
                        To turn either off, tap your picture at the top of the app, or your name on
                        a computer. Flip the switch and save. Every email also has a link to stop
                        receiving them.
                    </Text>
                    <Screenshot
                        alt="Email settings"
                        height={580}
                        src="email-settings"
                        width={684}
                    />
                </Section>

                <Section id="questions">
                    <Text>
                        Text the league at <TextUs />. Once you're signed in,{' '}
                        <strong>Contact Us</strong> works too. On a phone, it's under your picture at
                        the top.
                    </Text>
                </Section>
            </Box>
        </Container>
    )
}

export default HelpPage
