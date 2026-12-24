import { Box, Link } from '@mui/material'
import type React from 'react'
import { useEffect } from 'react'
import { Link as RouterLink } from 'react-router'

import {
    ReadingList,
    ReadingPage,
    ReadingSection,
    ReadingText,
    SectionLinks,
} from '~/components/common'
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

const Section: React.FC<React.PropsWithChildren<{ id: string }>> = ({ id, children }) => (
    <ReadingSection id={id} title={SECTIONS.find((s) => s.id === id)!.title}>
        {children}
    </ReadingSection>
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
            borderRadius: 4,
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
        <ReadingPage
            intro={
                <>
                    How the app works, from signing in to paying dues. League rules and weights are
                    on{' '}
                    <Link component={RouterLink} to="/about">
                        About CSOPL
                    </Link>
                    .
                </>
            }
            title="How to Use the App"
        >
            <SectionLinks sections={SECTIONS} />

            <Section id="signing-in">
                <ReadingText>
                    Tap <strong>Player Sign In</strong> and choose the Google account for the email you
                    signed up with. You'll stay signed in on that device for 30 days.
                </ReadingText>
                <ReadingText>
                    If it can't find your account, you probably picked a different Google
                    account. Try again with the right one, or text <TextUs />.
                </ReadingText>
                <ReadingText>
                    Google blocks sign-in inside the Facebook and Instagram apps. If you opened
                    the link there, open it in Chrome or Safari instead.
                </ReadingText>
            </Section>

            <Section id="home">
                <ReadingText>
                    <strong>Home</strong> opens on this week's match, with a button for the next
                    thing to do. Dues or a score left over from an earlier week show above it.
                </ReadingText>
                <ReadingText>
                    Below that are your place in the standings, your last matches and the ones
                    coming up. <strong>See All</strong> opens the full lists, where you can tap a
                    match you've played for the game-by-game score. Tap your rating to see how it
                    has changed.
                </ReadingText>
                <ReadingText>
                    In every list, a pair of numbers like{' '}
                    <Box component="strong" sx={{ color: 'primary.main' }}>
                        7
                    </Box>
                    :
                    <Box component="strong" sx={{ color: 'info.main' }}>
                        8
                    </Box>{' '}
                    is the weight: how many balls you need to win a game, then your opponent.
                </ReadingText>
            </Section>

            <Section id="setting-up">
                <ReadingText>
                    Each match belongs to a week, Monday to Sunday. Play it any time that week,
                    wherever you both agree.
                </ReadingText>
                <ReadingText>
                    Tap <strong>Message</strong> to chat with your opponent, no phone numbers
                    needed. The chat opens the week before your match and closes when the match
                    week ends, unless your scores don't match yet. A red label counts the messages you haven't read. League admins can read these
                    chats.
                </ReadingText>
                <Screenshot
                    alt="A chat between two players setting up their match"
                    height={1240}
                    src="chat"
                    width={780}
                />
            </Section>

            <Section id="scores">
                <ReadingText>
                    On match day, tap <strong>Start Scoring</strong> and keep score at the table:{' '}
                    <strong>+ Ball</strong> for each ball made, and <strong>−1</strong> for a foul,
                    which can take you below zero. The game ends when someone reaches their
                    number. <strong>Undo</strong> takes back the last ball, and{' '}
                    <strong>Flip</strong> turns your opponent's side around, for when they're across
                    the table.
                </ReadingText>
                <ReadingText>
                    You can also put it all in after you play. Tap <strong>Games</strong> to fix a
                    game or leave for now, since what you've entered stays on your phone. When
                    someone wins the match, check the games and tap <strong>Send Score</strong>.
                </ReadingText>
                <Screenshot
                    alt="Keeping score at the table"
                    height={1688}
                    src="score"
                    width={780}
                />
                <ReadingText>
                    Only one of you has to send the score, by the end of the match week. The other
                    sees it on their own phone, checks every game and taps{' '}
                    <strong>Accept Score</strong>. If something's wrong, tap{' '}
                    <strong>Enter My Own</strong> instead.
                </ReadingText>
                <ReadingText>
                    If your two scores don't match, you'll both see them side by side, and
                    whoever got it wrong taps <strong>Fix My Score</strong>. After a day without
                    a fix, it's settled by the{' '}
                    <Link component={RouterLink} to="/about#disputes">
                        dispute rules
                    </Link>
                    .
                </ReadingText>
            </Section>

            <Section id="dues">
                <ReadingText>
                    Once the score is confirmed, tap <strong>Pay Dues</strong> and pick Cash
                    App, Venmo or Zelle. Pay with the button or the QR code, then tap{' '}
                    <strong>I've Paid</strong> so the admin knows to look for it.
                </ReadingText>
                <Screenshot
                    alt="Paying dues by Cash App, Venmo or Zelle"
                    height={1464}
                    src="pay-dues"
                    width={652}
                />
                <ReadingText>
                    The match says it's waiting for the admin until they confirm. After
                    that, tap the match in your list of played matches and then{' '}
                    <strong>See Receipt</strong>. The match counts once both players' dues are
                    confirmed.
                </ReadingText>
                <Screenshot
                    alt="A receipt for paid dues"
                    height={784}
                    src="receipt"
                    width={652}
                />
            </Section>

            <Section id="emails">
                <ReadingText>The league sends two kinds of email:</ReadingText>
                <ReadingList
                    items={[
                        <>
                            <strong>Match reminders:</strong> your upcoming match.
                        </>,
                        <>
                            <strong>Email notifications:</strong> unread messages from your
                            opponent, scores that don't match, and league announcements.
                        </>,
                    ]}
                />
                <ReadingText>
                    To turn either off, tap your picture at the top of the app, or your name on
                    a computer. Flip the switch and save. Every email also has a link to stop
                    receiving them.
                </ReadingText>
                <Screenshot
                    alt="Email settings"
                    height={636}
                    src="email-settings"
                    width={780}
                />
            </Section>

            <Section id="questions">
                <ReadingText>
                    Text the league at <TextUs />. Once you're signed in,{' '}
                    <strong>Contact Us</strong> works too. On a phone, it's under your picture at
                    the top.
                </ReadingText>
            </Section>
        </ReadingPage>
    )
}

export default HelpPage
