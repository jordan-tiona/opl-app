import {
    Box,
    Container,
    Divider,
    Link,
    Paper,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Typography,
} from '@mui/material'
import type React from 'react'
import { Link as RouterLink } from 'react-router'

import { LeagueRules } from '~/components/common'
import { DISPUTE_RULES, pageMeta } from '~/lib'

import type { Route } from './+types/about'

export const meta: Route.MetaFunction = () => pageMeta('About CSOPL')

const WEIGHTS = [
    ['0–50', '8–8'],
    ['51–100', '8–7'],
    ['101–150', '9–7'],
    ['151–200', '9–6'],
    ['201–250', '10–6'],
    ['251–300', '10–5'],
    ['301–350', '11–5'],
    ['351–400', '11–4'],
    ['Over 400', '12–4'],
]

const POINTS = [
    ['3–0', '3 points', '0 points'],
    ['3–1', '2 points', '0 points'],
    ['3–2', '2 points', '1 point'],
]

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
    <section>
        <Typography gutterBottom component="h2" variant="h5">
            {title}
        </Typography>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>{children}</Box>
    </section>
)

const Text: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <Typography color="text.secondary" variant="body1">
        {children}
    </Typography>
)

const SmallTable: React.FC<{ head: string[]; rows: string[][] }> = ({ head, rows }) => (
    <TableContainer component={Paper} sx={{ width: 'fit-content', mx: 'auto' }} variant="outlined">
        <Table size="small">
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
        </Table>
    </TableContainer>
)

const BCA_RULES = 'https://www.billiards.com/blogs/articles/official-bca-one-pocket-rules'

const FACTS: { label: string; value: React.ReactNode }[] = [
    {
        label: 'Match',
        value: (
            <>
                Race to three,{' '}
                <Link href={BCA_RULES} rel="noopener noreferrer" target="_blank">
                    BCA one-pocket rules
                </Link>
            </>
        ),
    },
    { label: 'Schedule', value: 'One match a week, any day Monday to Sunday. No league night.' },
    { label: 'Weight', value: 'Set by the rating gap, from 8–8 to 12–4' },
    { label: 'Session', value: 'Weekly matches against the players in your division' },
    { label: 'Dues', value: '$10 a match, nearly all of it into the prize pool' },
    { label: 'Tournament', value: 'Top four in each division, double elimination' },
]

export const AboutPage: React.FC = () => {
    return (
        <Container maxWidth="md" sx={{ py: { xs: 4, md: 6 } }}>
            <Typography
                gutterBottom
                component="h1"
                sx={{ fontSize: { xs: '1.75rem', md: '2.5rem' } }}
                variant="h3"
            >
                About CSOPL
            </Typography>
            <Text>
                A handicapped one-pocket league in Colorado Springs. You play one weighted match a
                week, and the top of each division plays for the prize pool at the end of the session.
            </Text>

            <Paper sx={{ p: 2, mt: 3 }} variant="outlined">
                <Stack divider={<Divider flexItem />} spacing={1.25}>
                    {FACTS.map(({ label, value }) => (
                        <Stack direction="row" key={label} spacing={2}>
                            <Typography sx={{ width: 96, flexShrink: 0, fontWeight: 600 }} variant="body2">
                                {label}
                            </Typography>
                            <Typography color="text.secondary" variant="body2">
                                {value}
                            </Typography>
                        </Stack>
                    ))}
                </Stack>
            </Paper>
            <Divider sx={{ my: 4 }} />

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <Section title="Ratings and Weights">
                    <Text>
                        Ratings usually start at 600 and move after every game, more when the loser
                        finished further from out, and more in your first games. The gap between two
                        ratings sets the weight:
                    </Text>
                    <SmallTable head={['Rating Difference', 'Match Weight']} rows={WEIGHTS} />
                </Section>

                <Section title="Standings">
                    <Text>
                        Divisions run around ten players, and an odd number means byes. A match is
                        worth up to three points:
                    </Text>
                    <SmallTable head={['Score', 'Winner', 'Loser']} rows={POINTS} />
                    <Text>
                        A bye is worth your average points per match, rounded to the nearest point.
                        It's worked out from your matches so far, so it moves with your average
                        through the session.
                    </Text>
                    <Text>
                        Ties go to the better match record, then head-to-head, then whoever got there
                        first.
                    </Text>
                </Section>

                <Section title="Scores and Dues">
                    <Text>
                        Both players enter the score in the app, game by game, before the week is
                        over. If they don't agree, you sort it out between you (see Score Disputes
                        below). Once the score is confirmed, each player pays dues by Cash App, Venmo
                        or Zelle. The match counts for standings and ratings once both players' dues
                        are confirmed.
                    </Text>
                    <Text>
                        You set up each match with your opponent in the app.{' '}
                        <Link component={RouterLink} to="/help">
                            Help
                        </Link>{' '}
                        shows how it all works.
                    </Text>
                </Section>

                <Section title="Score Disputes">
                    <Text>
                        If your scores don't match, talk it over with your opponent and fix
                        whichever is wrong. If they still don't match after 24 hours:
                    </Text>
                    <Box component="ul" sx={{ mt: 0, pl: 3 }}>
                        {DISPUTE_RULES.map((rule) => (
                            <Typography
                                color="text.secondary"
                                component="li"
                                key={rule}
                                sx={{ mb: 0.5 }}
                            >
                                {rule}
                            </Typography>
                        ))}
                    </Box>
                    <Text>
                        Strikes last six months. A second strike brings a written warning. A third
                        forfeits the rest of the session: your remaining matches become byes for
                        your opponents, and so do any matches voided in disputes with you, and you
                        can't play in the end of session tournament. The admin can overturn any of
                        this, and can give a strike for a dispute that looks like cheating.
                    </Text>
                </Section>

                <Section title="End of Session Tournament">
                    <Text>
                        The top four in each division, depending on turnout, play a double-elimination
                        tournament when the session ends. League dues go into the prize pool, which adds
                        up to thousands of dollars. A small part, about $50 a session, pays for
                        hosting this app.
                    </Text>
                </Section>

                <Section title="League Rules">
                    <Text>By joining CSOPL, you agree to these rules.</Text>
                    <LeagueRules />
                </Section>
            </Box>
        </Container>
    )
}

export default AboutPage
