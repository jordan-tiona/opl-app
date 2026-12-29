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

// Straight to signing up: the front page skips that for anyone already signed in to Google
const GOOGLE_SIGN_UP_URL = 'https://accounts.google.com/signup'

const SECTIONS = [
    { id: 'signing-in', title: 'Signing In' },
    { id: 'buy-in', title: 'Paying Your Buy-In' },
    { id: 'home', title: 'Your Home Page' },
    { id: 'setting-up', title: 'Setting Up Your Match' },
    { id: 'no-shows', title: "If They Don't Show Up" },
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
                    You need a Google account that uses the same email you put on the join form. A
                    Gmail address already has one. Any other email, like Yahoo or Outlook, works
                    too. If you haven't made a Google account with it yet, create one for free at{' '}
                    <Link href={GOOGLE_SIGN_UP_URL} rel="noopener noreferrer" target="_blank">
                        accounts.google.com
                    </Link>
                    . When it asks you to pick a Gmail address, tap{' '}
                    <strong>Use your existing email</strong> instead.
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

            <Section id="buy-in">
                <ReadingText>
                    New players pay a $20 buy-in to join. You can pay as soon as you've signed up, and it
                    counts for the first session you play in. Your home page says when it's due. Tap{' '}
                    <strong>Pay $20</strong>, pay by Cash App, Venmo or Zelle, then tap{' '}
                    <strong>I've Paid</strong> so the admin knows to look for it.
                </ReadingText>
                <ReadingText>
                    The first time you use Cash App, Venmo or Zelle, the app asks for your name
                    there, so the admin knows the payment is yours. Other players can't see it. You
                    can change it in <strong>Your Account</strong>.
                </ReadingText>
                <Screenshot
                    alt="A new player's home page, asking for their buy-in"
                    height={808}
                    src="buy-in"
                    width={780}
                />
                <ReadingText>
                    The buy-in covers your dues for your final two matches of that session. If you
                    quit or are removed before then, or one of those matches isn't played, what's
                    left goes into the prize pool.
                </ReadingText>
            </Section>

            <Section id="home">
                <ReadingText>
                    <strong>Home</strong> opens on this week's match, with a button for the next
                    thing to do. If a match from an earlier week still needs its dues or score sorted out,
                    it shows at the top until that's done.
                </ReadingText>
                <ReadingText>
                    Below that are your place in the standings, your last matches and the ones
                    coming up. <strong>See All</strong> opens the full lists, where you can tap a
                    match you've played for the game-by-game score. Tap your place, your record or
                    your rating to see more about it.
                </ReadingText>
                <ReadingText>
                    Displayed weights in the app like{' '}
                    <Box component="strong" sx={{ color: 'primary.main' }}>
                        7
                    </Box>
                    :
                    <Box component="strong" sx={{ color: 'info.main' }}>
                        8
                    </Box>{' '}
                    show your weight first, opponent's second.
                </ReadingText>
                <Screenshot
                    alt="A player's home page, with this week's match at the top"
                    height={2576}
                    src="home"
                    width={780}
                />
            </Section>

            <Section id="setting-up">
                <ReadingText>
                    Weeks run from Monday through Sunday. Decide when and where to play this week's match with your opponent.
                    Message them by <strong>Wednesday</strong> to set it up.
                </ReadingText>
                <ReadingText>
                    Tap <strong>Message</strong> to chat with your opponent, no phone numbers
                    needed. The chat opens the week before your match and closes when the match
                    week ends, unless your scores don't match yet.
                </ReadingText>
                <ReadingText>
                    <Box component="strong" sx={{ color: 'primary.main' }}>
                        Note: League admins can read these chats.
                    </Box>
                </ReadingText>
                <ReadingText>
                    If you agree on a time by text, post it in the chat too.
                </ReadingText>
                <Screenshot
                    alt="A chat between two players setting up their match"
                    height={1240}
                    src="chat"
                    width={780}
                />
            </Section>

            <Section id="no-shows">
                <ReadingText>
                    If your opponent doesn't answer or doesn't show up, tap{' '}
                    <strong>Report a No-Show</strong> on your home page. You have until the end of
                    the <strong>Monday</strong> after your match week.
                </ReadingText>
                <Screenshot
                    alt="Reporting that an opponent didn't answer or show up"
                    height={1688}
                    src="no-show"
                    width={780}
                />
                <ReadingText>
                    The admin reads your chat and decides, and you'll get a message either way. If
                    it shows you tried, you'll get a bye and they'll get a strike. If neither of
                    you tried, the match doesn't count for either of you.
                </ReadingText>
            </Section>

            <Section id="scores">
                <ReadingText>
                    When you play your match, tap <strong>Start Scoring</strong> to keep the score while you play.
                    Lag or flip for the break, and tap who won. Alternating breaks, and rack your own. A cue ball
                    next to a player's name shows whose break it is in each game.
                </ReadingText>
                <ReadingText>
                    Tap <strong>+ Ball</strong> for each ball made, and <strong>−1</strong> for a foul. The game
                    ends when someone reaches their number. Tap <strong>Undo</strong> if you made a mistake.
                    Tap <strong>Flip</strong> to turn your opponent's side around and let them keep their own score.
                </ReadingText>
                <ReadingText>
                    Didn't score during your match? You can also put it all in after you play.
                    Tap <strong>Games</strong> to fix a game or leave for now; game scores will stay on your phone.
                    When someone wins the match, check the games and tap <strong>Send Score</strong>.
                </ReadingText>
                <Screenshot
                    alt="Keeping score at the table"
                    height={1688}
                    src="score"
                    width={780}
                />
                <ReadingText>
                    You can each keep score, but only one player <strong>has</strong> to submit it by the end of the week.
                    If your opponent has submitted the score you can <strong>Check the Score</strong> they submitted on your
                    home page and either <strong>Accept Score</strong> or <strong>Enter My Own</strong>.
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
                    <strong>I've Paid</strong> so the admin knows to look for it. If you paid a
                    buy-in, it covers your final two matches of the session, so there's nothing to
                    pay after those.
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
                            <strong>Email notifications:</strong> your session schedule, unread
                            messages from your opponent, scores that don't match, and league announcements.
                        </>,
                    ]}
                />
                <ReadingText>
                    To turn either off, tap <strong>More</strong> and then{' '}
                    <strong>Your Account</strong>, or your name on desktop. Flip the switch and save.
                    Every email also has a link to stop receiving them.
                </ReadingText>
                <Screenshot
                    alt="Email settings"
                    height={642}
                    src="email-settings"
                    width={780}
                />
            </Section>

            <Section id="questions">
                <ReadingText>
                    Text the league at <TextUs />. Once you're signed in,{' '}
                    <strong>Contact Us</strong> works too. On a phone, it's under{' '}
                    <strong>More</strong>.
                </ReadingText>
            </Section>
        </ReadingPage>
    )
}

export default HelpPage
