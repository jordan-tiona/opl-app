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

import { LEAGUE_PHONE, LEAGUE_SMS, markHelpSeen, pageMeta } from '~/lib'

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
        meaning: 'Enter the score after you play.',
    },
    {
        icon: ScheduleIcon,
        color: 'info',
        name: 'Score pending',
        meaning: 'Yours is in, waiting on your opponent. Tap to view or change it.',
    },
    {
        icon: ErrorIcon,
        color: 'warning',
        name: "Scores don't match",
        meaning: 'Tap to compare the two.',
    },
    {
        icon: ErrorIcon,
        color: 'error',
        name: 'Disputed',
        meaning:
            'Not sorted out in time, and too different to settle by the rules. The admin will settle it.',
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
        meaning: 'Pay for this match.',
    },
    {
        icon: ScheduleIcon,
        color: 'warning',
        name: 'Payment pending',
        meaning: 'Paid, waiting for the admin to confirm.',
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

                <Section id="your-profile">
                    <Text>
                        Everything for your matches is on <strong>Home</strong>. On a phone it
                        has three tabs:
                    </Text>
                    <Box component="ul" sx={{ m: 0, pl: 3, color: 'text.secondary' }}>
                        <li>
                            <strong>Overview:</strong> the matches that need something from you,
                            plus your stats and rating history.
                        </li>
                        <li>
                            <strong>Upcoming:</strong> your full schedule.
                        </li>
                        <li>
                            <strong>Completed:</strong> your results. Tap a match for the
                            game-by-game score.
                        </li>
                    </Box>
                    <Text>
                        The icons on each match show where it stands and what's next. Tap one to see
                        its name.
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
                </Section>

                <Section id="setting-up">
                    <Text>
                        Each match belongs to a week, Monday to Sunday. Play it any time that week,
                        wherever you both agree.
                    </Text>
                    <Text>
                        Tap <strong>Message</strong> to chat with your opponent, no phone numbers
                        needed. The chat opens the week before your match and closes when the match
                        week ends, unless your scores don&apos;t match yet. A red dot means an unread message. League admins can read these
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
                        After you play, tap <strong>Enter score</strong> on that match. Tap{' '}
                        <strong>Add Game</strong> for each game, then use <strong>+</strong> and{' '}
                        <strong>−</strong> to set each player's ball count, which can go below zero
                        for fouls. A game turns green when someone reaches their weight. Once
                        someone has three games, tap <strong>Submit Score</strong>.
                    </Text>
                    <Screenshot
                        alt="Entering the score for a match, game by game"
                        height={1990}
                        src="score"
                        width={780}
                    />
                    <Text>
                        You and your opponent each enter the score separately, by the end of the
                        match week. If they agree, the score is confirmed. If not, you'll both see
                        the two versions side by side, and whoever got it wrong taps{' '}
                        <strong>Edit &amp; Resubmit</strong>. After a day without a fix, the admin
                        settles it.
                    </Text>
                </Section>

                <Section id="dues">
                    <Text>
                        Once the score is confirmed, tap <strong>Pay dues</strong> and pick Cash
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
                        The icon shows <strong>Payment pending</strong> until the admin confirms,
                        then turns into a green <strong>Dues paid</strong> icon you can tap for a
                        receipt. The match counts once both players' dues are confirmed.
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
                        To turn either off, open <strong>Home</strong>, tap the pencil by your
                        name, flip the switch and save. Every email also has a link to stop
                        receiving them.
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
