import {
    Box,
    Container,
    Divider,
    Link,
    Paper,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Typography,
} from '@mui/material'
import type React from 'react'

import { pageMeta } from '~/lib/meta'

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

export const AboutPage: React.FC = () => {
    return (
        <Container maxWidth="md" sx={{ py: { xs: 4, md: 6 } }}>
            <Typography
                gutterBottom
                component="h1"
                sx={{ fontSize: { xs: '1.75rem', md: '2.5rem' } }}
                variant="h3"
            >
                What is CSOPL?
            </Typography>
            <Divider sx={{ mb: 4 }} />

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <Text>
                    The Colorado Springs One Pocket League is a weekly one-pocket league for players
                    of every level. You play one match a week against someone in your division, with
                    the weight set by your ratings so both players have a real chance to win. The
                    top players in each division are invited to a tournament at the end of the
                    session.
                </Text>

                <Section title="Your Match Each Week">
                    <Text>
                        Every match is a race to three games, played by the{' '}
                        <Link
                            href="https://www.billiards.com/blogs/articles/official-bca-one-pocket-rules"
                            rel="noopener noreferrer"
                            target="_blank"
                        >
                            official BCA one-pocket rules
                        </Link>
                        . There's no set league night. You and your opponent pick any time from
                        Monday to Sunday of that week.
                    </Text>
                    <Text>
                        Your full schedule is in the app. You can message your opponent there to
                        agree on a time and place, starting the week before your match, without
                        trading phone numbers. You'll also get a reminder email, which you can turn
                        off in your profile.
                    </Text>
                    <Text>
                        After the match, you each enter the score of every game in the app before
                        the week is over. If your scores don't agree, you'll both be asked to check
                        them, and the league admin steps in if it isn't settled within a day.
                    </Text>
                </Section>

                <Section title="Ratings and Weights">
                    <Text>
                        New players normally start with a rating of 600. Your rating goes up with
                        each game you win and down with each game you lose, and it moves more when
                        the loser had more balls left to make. It also moves more in your first
                        games, then settles as you play.
                    </Text>
                    <Text>
                        The difference between two players' ratings sets the weight, which is how
                        many balls each player needs to win a game. At 9–7, for example, the
                        higher-rated player needs nine balls and the lower-rated player needs seven.
                    </Text>
                    <SmallTable head={['Rating Difference', 'Match Weight']} rows={WEIGHTS} />
                </Section>

                <Section title="Divisions and Sessions">
                    <Text>
                        Divisions usually have around ten players, depending on how many sign up for
                        the session. Over a session you play everyone in your division twice. If
                        your division has an odd number of players, you'll have a bye some weeks.
                        Each match is worth up to three points toward the standings:
                    </Text>
                    <SmallTable head={['Score', 'Winner', 'Loser']} rows={POINTS} />
                    <Text>
                        If players are tied on points, the one with the better match record ranks
                        higher. If that's the same too, it goes to whoever won the matches they
                        played against each other, then to whoever reached that score first.
                    </Text>
                </Section>

                <Section title="League Dues">
                    <Text>
                        Each player pays league dues for every match (currently $10 per match). Once
                        your scores are confirmed, you can pay from your profile by Cash App, Venmo
                        or Zelle. A match counts toward the standings and your rating once the admin
                        has confirmed both players' dues.
                    </Text>
                </Section>

                <Section title="End of Session Tournament">
                    <Text>
                        The top players in each division are invited to a double-elimination
                        tournament at the end of the session. The plan is to take the top four from
                        each division, depending on how many people are playing. All league dues go
                        into the prize pool, which adds up to thousands of dollars.
                    </Text>
                </Section>
            </Box>
        </Container>
    )
}

export default AboutPage
