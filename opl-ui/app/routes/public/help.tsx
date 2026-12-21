import ChatIcon from '@mui/icons-material/Chat'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import EditIcon from '@mui/icons-material/Edit'
import ErrorIcon from '@mui/icons-material/Error'
import PaidIcon from '@mui/icons-material/Paid'
import PaymentsIcon from '@mui/icons-material/Payments'
import ScheduleIcon from '@mui/icons-material/Schedule'
import { Box, Container, Divider, Link, Paper, Stack, Typography } from '@mui/material'
import type React from 'react'
import { useEffect } from 'react'
import { Link as RouterLink } from 'react-router'

import { LEAGUE_PHONE, LEAGUE_SMS } from '~/lib/contact'
import { markHelpSeen } from '~/lib/help-hint'
import { pageMeta } from '~/lib/meta'

import type { Route } from './+types/help'

export const meta: Route.MetaFunction = () => pageMeta('Help')

type IconColor = 'inherit' | 'info' | 'warning' | 'error' | 'success'

// The same icons and colors as the match cards on the profile page
const ICONS: { icon: React.ElementType; color: IconColor; name: string; meaning: string }[] = [
    { icon: ChatIcon, color: 'inherit', name: 'Message', meaning: 'Chat with your opponent.' },
    {
        icon: EditIcon,
        color: 'inherit',
        name: 'Enter score',
        meaning: "Enter the score once you've played.",
    },
    {
        icon: ScheduleIcon,
        color: 'info',
        name: 'Score pending',
        meaning:
            "You've entered your score and are waiting on your opponent. Tap to see or change it.",
    },
    {
        icon: ErrorIcon,
        color: 'warning',
        name: "Scores don't match",
        meaning: 'Your scores are different. Tap to compare them.',
    },
    {
        icon: ErrorIcon,
        color: 'error',
        name: 'Disputed',
        meaning: "The scores weren't sorted out in time, so the admin will settle it.",
    },
    {
        icon: CheckCircleIcon,
        color: 'success',
        name: 'Score confirmed',
        meaning: 'Both scores agree.',
    },
    {
        icon: PaymentsIcon,
        color: 'success',
        name: 'Pay dues',
        meaning: 'Pay your dues for this match.',
    },
    {
        icon: ScheduleIcon,
        color: 'warning',
        name: 'Payment pending',
        meaning: "You've paid and the admin hasn't confirmed it yet.",
    },
    {
        icon: PaidIcon,
        color: 'success',
        name: 'Dues paid',
        meaning: 'Confirmed. Tap for a receipt.',
    },
]

const SECTIONS = [
    { id: 'signing-in', title: 'Signing In' },
    { id: 'your-profile', title: 'Your Profile' },
    { id: 'setting-up', title: 'Setting Up Your Match' },
    { id: 'scores', title: 'Entering Your Score' },
    { id: 'dues', title: 'Paying Dues' },
    { id: 'emails', title: 'Emails' },
    { id: 'questions', title: 'Still Stuck?' },
]

const Section: React.FC<{ id: string; children: React.ReactNode }> = ({ id, children }) => (
    <Box component="section" id={id} sx={{ scrollMarginTop: 80 }}>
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
    // Once a player has been here, the profile stops pointing them to it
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
                Everything you need for your matches is in the app. This page walks through it. For
                the league rules, ratings and weights, see{' '}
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
                        When you join, the league admin adds you using the email address you signed
                        up with. Tap <strong>Sign In</strong> and choose the Google account with
                        that email. You'll stay signed in on that device for 30 days.
                    </Text>
                    <Text>
                        If it says it couldn't find your account, you probably picked a different
                        Google account. Sign in again and choose the one you signed up with. Still
                        can't get in? Text <TextUs />.
                    </Text>
                    <Text>
                        Google doesn't allow signing in inside the Facebook or Instagram apps. If
                        you opened the link from one of them, open it in Chrome or Safari instead.
                    </Text>
                </Section>

                <Section id="your-profile">
                    <Text>
                        <strong>My Profile</strong> is your home base. On a phone it has three tabs:
                    </Text>
                    <Box component="ul" sx={{ m: 0, pl: 3, color: 'text.secondary' }}>
                        <li>
                            <strong>Overview</strong> shows the matches that need something from
                            you, then your stats and rating history.
                        </li>
                        <li>
                            <strong>Upcoming</strong> is your whole schedule.
                        </li>
                        <li>
                            <strong>Completed</strong> has your results. Tap a match to see every
                            game.
                        </li>
                    </Box>
                    <Text>
                        Each match shows the week it's in, your opponent and the weight. The icons
                        on it show where things stand and what you can do next:
                    </Text>
                    <Screenshot
                        alt="Two match cards with their icons"
                        height={610}
                        src="match-icons"
                        width={716}
                    />
                    <Paper sx={{ p: 2 }} variant="outlined">
                        <Stack spacing={1.5}>
                            {ICONS.map(({ icon: Icon, color, name, meaning }) => (
                                <Stack
                                    alignItems="flex-start"
                                    direction="row"
                                    key={name}
                                    spacing={1.5}
                                >
                                    <Icon color={color} sx={{ fontSize: 22, mt: 0.25 }} />
                                    <Typography color="text.secondary" variant="body2">
                                        <Box component="strong" sx={{ color: 'text.primary' }}>
                                            {name}:
                                        </Box>{' '}
                                        {meaning}
                                    </Typography>
                                </Stack>
                            ))}
                        </Stack>
                    </Paper>
                    <Text>Tap any icon to see its name.</Text>
                </Section>

                <Section id="setting-up">
                    <Text>
                        Each match is set for a week, Monday to Sunday. You and your opponent pick a
                        time and place that works for both of you, any day that week.
                    </Text>
                    <Text>
                        Tap the <strong>Message</strong> icon to chat with your opponent, so you
                        don't need to trade phone numbers. The chat opens the week before your match
                        and closes when your match week ends. A red dot means you have a message you
                        haven't read. League admins can read these chats too.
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
                        After you play, tap the <strong>Enter score</strong> icon on that match. For
                        each game, tap <strong>Add Game</strong>, then use <strong>+</strong> and{' '}
                        <strong>−</strong> to set how many balls each of you made. Balls can go
                        below zero for fouls. A game turns green once someone reaches their weight.
                        When someone has won three games, tap <strong>Submit Score</strong>.
                    </Text>
                    <Screenshot
                        alt="Entering the score for a match, game by game"
                        height={1990}
                        src="score"
                        width={780}
                    />
                    <Text>
                        You and your opponent each enter the score on your own, by the end of the
                        match week. If your scores agree, the score is confirmed. If they don't,
                        you'll both see <strong>Scores don't match</strong> with the two scores side
                        by side. Work out which one is right, and whoever got it wrong taps{' '}
                        <strong>Edit &amp; Resubmit</strong>. If it isn't sorted out within a day,
                        the admin is notified and settles it.
                    </Text>
                </Section>

                <Section id="dues">
                    <Text>
                        Dues are paid per match, once the score is confirmed. Tap the{' '}
                        <strong>Pay dues</strong> icon and choose Cash App, Venmo or Zelle. Pay with
                        the button or by scanning the code, then tap <strong>I've Paid</strong> so
                        the admin knows to look for it.
                    </Text>
                    <Screenshot
                        alt="Paying dues by Cash App, Venmo or Zelle"
                        height={1292}
                        src="pay-dues"
                        width={652}
                    />
                    <Text>
                        The icon shows <strong>Payment pending</strong> until the admin confirms
                        your payment. Then it turns into a green <strong>Dues paid</strong> icon,
                        which you can tap for a receipt. The match counts toward the standings and
                        ratings once both players' dues are confirmed.
                    </Text>
                    <Screenshot
                        alt="A receipt for paid dues"
                        height={788}
                        src="receipt"
                        width={652}
                    />
                </Section>

                <Section id="emails">
                    <Text>The league can email you about:</Text>
                    <Box component="ul" sx={{ m: 0, pl: 3, color: 'text.secondary' }}>
                        <li>
                            <strong>Match reminders:</strong> a reminder about your upcoming match.
                        </li>
                        <li>
                            <strong>Email notifications:</strong> messages from your opponent you
                            haven't read, scores that don't match, and league announcements.
                        </li>
                    </Box>
                    <Text>
                        To change these, open <strong>My Profile</strong>, tap the pencil next to
                        your name, switch either one off and tap save. Every email also has a link
                        to stop them.
                    </Text>
                    <Screenshot
                        alt="Email settings on the profile page"
                        height={580}
                        src="email-settings"
                        width={684}
                    />
                </Section>

                <Section id="questions">
                    <Text>
                        Text the league at <TextUs />. Once you're signed in, you can also use{' '}
                        <strong>Contact Us</strong> in the menu to send a question or feedback.
                    </Text>
                </Section>
            </Box>
        </Container>
    )
}

export default HelpPage
