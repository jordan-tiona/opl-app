import {
    Box,
    Card,
    Link,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
} from '@mui/material'
import type React from 'react'
import { Link as RouterLink } from 'react-router'

import {
    LeagueRules,
    ReadingList,
    ReadingPage,
    ReadingSection,
    ReadingText,
    SectionLinks,
} from '~/components/common'
import { BCA_RULES_URL, DISPUTE_RULES, pageMeta, WEIGHTS } from '~/lib'

import type { Route } from './+types/about'
import { Fact, FactLabel, Facts, FactValue, SmallTable } from './about.styles'

export const meta: Route.MetaFunction = () => pageMeta('About CSOPL')

const WEIGHT_ROWS = WEIGHTS.map(({ upTo, higher, lower }, i) => {
    const from = i === 0 ? 0 : WEIGHTS[i - 1].upTo + 1

    return [upTo === Infinity ? `Over ${from - 1}` : `${from}–${upTo}`, `${higher}–${lower}`]
})

const POINTS = [
    ['3–0', '3 points', '0 points'],
    ['3–1', '2 points', '0 points'],
    ['3–2', '2 points', '1 point'],
]

const SECTIONS = [
    { id: 'weights', title: 'Ratings and Weights' },
    { id: 'standings', title: 'Standings' },
    { id: 'scores', title: 'Scores and Dues' },
    { id: 'disputes', title: 'Score Disputes' },
    { id: 'tournament', title: 'End of Session Tournament' },
    { id: 'rules', title: 'League Rules' },
]

const Section: React.FC<React.PropsWithChildren<{ id: string }>> = ({ id, children }) => (
    <ReadingSection id={id} title={SECTIONS.find((s) => s.id === id)!.title}>
        {children}
    </ReadingSection>
)

const TableCard: React.FC<{ head: string[]; rows: string[][] }> = ({ head, rows }) => (
    <Card sx={{ maxWidth: 440 }}>
        <SmallTable>
            <TableHead>
                <TableRow>
                    {head.map((label) => (
                        <TableCell key={label}>{label}</TableCell>
                    ))}
                </TableRow>
            </TableHead>
            <TableBody>
                {rows.map((row) => (
                    <TableRow key={row[0]}>
                        {row.map((cell, i) => (
                            <TableCell key={head[i]}>{cell}</TableCell>
                        ))}
                    </TableRow>
                ))}
            </TableBody>
        </SmallTable>
    </Card>
)

const FACTS: { label: string; value: React.ReactNode }[] = [
    {
        label: 'Match',
        value: (
            <>
                Race to three,{' '}
                <Link href={BCA_RULES_URL} rel="noopener noreferrer" target="_blank">
                    BCA one-pocket rules
                </Link>
            </>
        ),
    },
    { label: 'Schedule', value: 'One match a week, any day Monday to Sunday. No league night.' },
    {
        label: 'Weight',
        value: (
            <>
                Set by the rating gap, from 8–8 to{' '}
                <Box component="span" sx={{ whiteSpace: 'nowrap' }}>
                    12–4
                </Box>
            </>
        ),
    },
    { label: 'Break', value: 'Lag or flip for the break. Alternating breaks. Rack your own.' },
    { label: 'Session', value: 'Weekly matches against the players in your division' },
    { label: 'Dues', value: '$10 a match, nearly all of it into the prize pool' },
    { label: 'Buy-in', value: '$20 to join, which covers your final two matches of the session' },
    { label: 'Tournament', value: 'Top four in each division, double elimination' },
]

export const AboutPage: React.FC = () => {
    return (
        <ReadingPage
            intro="A handicapped one-pocket league in Colorado Springs. You play one weighted match a week, and the top of each division plays for the prize pool at the end of the session."
            title="About CSOPL"
        >
            <Facts component="dl">
                {FACTS.map(({ label, value }) => (
                    <Fact key={label}>
                        <FactLabel>{label}</FactLabel>
                        <FactValue>{value}</FactValue>
                    </Fact>
                ))}
            </Facts>
            <SectionLinks sections={SECTIONS} />

            <Section id="weights">
                <ReadingText>
                    Ratings usually start at 600 and move after every game, more when the loser
                    finished further from out, and more in your first games. The gap between two
                    ratings sets the weight:
                </ReadingText>
                <TableCard head={['Rating Difference', 'Match Weight']} rows={WEIGHT_ROWS} />
                <ReadingText>
                    It's unlikely, but the weight system could change during a session. If it does,
                    it'll be announced in the app first.
                </ReadingText>
            </Section>

            <Section id="standings">
                <ReadingText>
                    Divisions run around ten players, and an odd number means byes. A match is
                    worth up to three points:
                </ReadingText>
                <TableCard head={['Score', 'Winner', 'Loser']} rows={POINTS} />
                <ReadingText>
                    A bye is worth your average points per match, rounded to the nearest point.
                    It's worked out from your matches so far, so it moves with your average
                    through the session.
                </ReadingText>
                <ReadingText>
                    Ties go to the better match record, then head-to-head, then whoever got there
                    first.
                </ReadingText>
            </Section>

            <Section id="scores">
                <ReadingText>
                    One player sends the score in the app, game by game, before the week is over.
                    The other checks it and accepts it, or enters their own if something's wrong.
                    If the two don't match, you sort it out between you (see Score Disputes
                    below). Once the score is confirmed, each player pays dues by Cash App, Venmo
                    or Zelle. The match counts for standings and ratings once both players' dues
                    are confirmed.
                </ReadingText>
                <ReadingText>
                    To join, you pay $20 up front in the app. It covers your dues for your final
                    two matches of the session. If you quit or are removed before then, or one of
                    those matches isn't played, what's left goes into the prize pool.
                </ReadingText>
                <ReadingText>
                    You set up each match with your opponent in the app's chat. Message them by
                    Wednesday. If they don't answer or don't show up, tell the admin by the end of
                    the following Monday: if the chat shows you tried, you'll get a bye and they'll
                    get a strike. If neither of you tried, the match doesn't count for either of
                    you.
                </ReadingText>
                <ReadingText>
                    Help shows how to{' '}
                    <Link component={RouterLink} to="/help#buy-in">
                        pay your buy-in
                    </Link>
                    ,{' '}
                    <Link component={RouterLink} to="/help#setting-up">
                        set up a match
                    </Link>{' '}
                    and{' '}
                    <Link component={RouterLink} to="/help#no-shows">
                        report a no-show
                    </Link>
                    .
                </ReadingText>
            </Section>

            <Section id="disputes">
                <ReadingText>
                    If your scores don't match, talk it over with your opponent and fix
                    whichever is wrong. If they still don't match after 24 hours:
                </ReadingText>
                <ReadingList items={DISPUTE_RULES} />
                <ReadingText>
                    You also get a strike for a match you didn't answer about or show up for.
                    Strikes last six months. A second strike brings a written warning. A third
                    forfeits the rest of the session: your remaining matches become byes for
                    your opponents, and so do any matches voided in disputes with you, and you
                    can't play in the end of session tournament. The admin can overturn any of
                    this, and can give a strike for a dispute that looks like cheating.
                </ReadingText>
            </Section>

            <Section id="tournament">
                <ReadingText>
                    The top four in each division, depending on turnout, play a double-elimination
                    tournament when the session ends. League dues go into the prize pool, which adds
                    up to thousands of dollars. A small part, about $50 a session, pays for
                    hosting this app.
                </ReadingText>
            </Section>

            <Section id="rules">
                <ReadingText>By joining CSOPL, you agree to these rules.</ReadingText>
                <LeagueRules />
            </Section>
        </ReadingPage>
    )
}

export default AboutPage
