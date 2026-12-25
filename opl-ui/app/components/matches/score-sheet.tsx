import type { Match, Player } from '~/lib'

import {
    BlankCell,
    ChoiceCell,
    Heading,
    Logo,
    Sheet,
    SheetDate,
    SheetHeader,
    SheetTable,
    SheetTitle,
    Signature,
    SignatureLabel,
    SignatureLine,
    SignatureName,
    Signatures,
} from './score-sheet.styles'

const GAMES = [1, 2, 3, 4, 5]

interface ScoreSheetProps {
    match: Match
    players: Player[]
}

function formatDate(dateString: string): string {
    return new Date(dateString).toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    })
}

export const ScoreSheet: React.FC<ScoreSheetProps> = ({ match, players }) => {
    const player1 = players.find((p) => p.player_id === match.player1_id)
    const player2 = players.find((p) => p.player_id === match.player2_id)
    const p1Name = player1 ? `${player1.first_name} ${player1.last_name}` : 'Unknown'
    const p2Name = player2 ? `${player2.first_name} ${player2.last_name}` : 'Unknown'
    const p1Rating = player1?.rating ?? match.player1_rating
    const p2Rating = player2?.rating ?? match.player2_rating

    return (
        <Sheet>
            <SheetHeader>
                <Logo alt="CSOPL Logo" src="/img/csopl-logo-print.svg" />
                <div>
                    <SheetTitle>CSOPL Score Sheet</SheetTitle>
                    <SheetDate>{formatDate(match.scheduled_date)}</SheetDate>
                </div>
            </SheetHeader>

            <SheetTable>
                <thead>
                    <tr>
                        <th>Player</th>
                        <th>Rating</th>
                        <th>Weight (Race To)</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>{p1Name}</td>
                        <td>{p1Rating}</td>
                        <td>{match.player1_weight}</td>
                    </tr>
                    <tr>
                        <td>{p2Name}</td>
                        <td>{p2Rating}</td>
                        <td>{match.player2_weight}</td>
                    </tr>
                </tbody>
            </SheetTable>

            <Heading>Game Scores</Heading>
            <SheetTable>
                <thead>
                    <tr>
                        <th>Player</th>
                        {GAMES.map((n) => (
                            <th key={n}>Game {n}</th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {[p1Name, p2Name].map((name, i) => (
                        <tr key={i}>
                            <td>{name}</td>
                            {GAMES.map((n) => (
                                <BlankCell key={n}>&nbsp;</BlankCell>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </SheetTable>

            <Heading>Lag / Flip Winner</Heading>
            <SheetTable>
                <tbody>
                    <tr>
                        <ChoiceCell>☐ {p1Name}</ChoiceCell>
                        <ChoiceCell>☐ {p2Name}</ChoiceCell>
                    </tr>
                </tbody>
            </SheetTable>

            <Heading>Match Winner (circle one)</Heading>
            <SheetTable sx={{ mb: '30px' }}>
                <tbody>
                    <tr>
                        <ChoiceCell sx={{ height: 40 }}>{p1Name}</ChoiceCell>
                        <ChoiceCell sx={{ height: 40 }}>{p2Name}</ChoiceCell>
                    </tr>
                </tbody>
            </SheetTable>

            <Heading sx={{ mb: 2 }}>Signatures</Heading>
            <Signatures>
                {[p1Name, p2Name].map((name, i) => (
                    <Signature key={i}>
                        <SignatureName>{name}</SignatureName>
                        <SignatureLine />
                        <SignatureLabel>Signature</SignatureLabel>
                    </Signature>
                ))}
            </Signatures>
        </Sheet>
    )
}
