import { AddIcon } from '~/components/icons'
import { type GameScore, LOWEST_BALLS } from '~/lib'

import {
    type Accent,
    AddBallButton,
    BallButtons,
    BallCount,
    BallMeter,
    BallSegment,
    BallsMade,
    BallsNeeded,
    BallsOwed,
    Board,
    CenterLine,
    CenterNote,
    CueBall,
    Frame,
    GameDot,
    GamesWon,
    HalfPanel,
    HeaderBar,
    HeaderText,
    PlayerName,
    PlayerRow,
    PlayerWeight,
    RemoveBallButton,
    Subtitle,
    Title,
} from './scoreboard.styles'

/** What every scoring screen sits in. */
export const ScoreFrame: React.FC<React.PropsWithChildren> = ({ children }) => (
    <Frame data-scoreboard>{children}</Frame>
)

/** The bar at the top: buttons on both sides of a title. */
export const ScoreHeader: React.FC<{
    title: string
    subtitle: React.ReactNode
    left: React.ReactNode
    right: React.ReactNode
}> = ({ title, subtitle, left, right }) => (
    <HeaderBar>
        {left}
        <HeaderText>
            <Title>{title}</Title>
            <Subtitle>{subtitle}</Subtitle>
        </HeaderText>
        {right}
    </HeaderBar>
)

interface HalfProps {
    /** "You", or the opponent's first name */
    name: string
    balls: number
    weight: number
    wins: number
    race: number
    accent: Accent
    /** This game is their break */
    breaks: boolean
    /** Turned around, for a player across the table */
    flipped?: boolean
    onChange: (balls: number) => void
}

const Half: React.FC<HalfProps> = ({
    name,
    balls,
    weight,
    wins,
    race,
    accent,
    breaks,
    flipped = false,
    onChange,
}) => {
    const isMe = name === 'You'
    const who = isMe ? 'you' : name
    const owed = balls < 0

    return (
        <HalfPanel accent={accent} aria-label={name} flipped={flipped}>
            <PlayerRow>
                <PlayerName>{name}</PlayerName>
                {breaks && (
                    <CueBall
                        aria-label={isMe ? 'You break this game' : `${name} breaks this game`}
                        role="img"
                    />
                )}
                <PlayerWeight>
                    {isMe ? 'need' : 'needs'} {weight}
                </PlayerWeight>
                <GamesWon aria-label={`Games won: ${wins}`} role="img">
                    {Array.from({ length: race }, (_, i) => (
                        <GameDot filled={i < wins} key={i} />
                    ))}
                </GamesWon>
            </PlayerRow>

            <BallCount>
                <BallsMade owed={owed}>{String(balls).replace('-', '−')}</BallsMade>
                <BallsNeeded>/ {weight}</BallsNeeded>
            </BallCount>

            {owed ? (
                <BallsOwed>
                    {isMe ? 'owe' : 'owes'} {-balls} {balls === -1 ? 'ball' : 'balls'}
                </BallsOwed>
            ) : (
                <BallMeter aria-hidden>
                    {Array.from({ length: weight }, (_, i) => (
                        <BallSegment filled={i < balls} key={i} />
                    ))}
                </BallMeter>
            )}

            <BallButtons>
                <RemoveBallButton
                    aria-label={`One ball less for ${who}`}
                    disabled={balls <= LOWEST_BALLS}
                    onClick={() => onChange(balls - 1)}
                >
                    −1
                </RemoveBallButton>
                <AddBallButton
                    aria-label={`One ball more for ${who}`}
                    disabled={balls >= weight}
                    onClick={() => onChange(balls + 1)}
                >
                    <AddIcon sx={{ fontSize: 30, strokeWidth: 3 }} />
                    Ball
                </AddBallButton>
            </BallButtons>
        </HalfPanel>
    )
}

interface ScoreboardProps {
    game: GameScore
    /** The player's own first */
    weights: [number, number]
    wins: [number, number]
    race: number
    opponent: string
    flipped: boolean
    /** Shown between the two halves */
    note?: string
    /** Who breaks this game, if that's known */
    breaker?: 1 | 2 | null
    onChange: (game: GameScore, who: 'you' | 'them') => void
}

/** Both players' ball counts, big enough to use at the table. */
export const Scoreboard: React.FC<ScoreboardProps> = ({
    game,
    weights,
    wins,
    race,
    opponent,
    flipped,
    note,
    breaker,
    onChange,
}) => (
    <Board>
        <Half
            accent="info"
            balls={game.player2Score}
            breaks={breaker === 2}
            flipped={flipped}
            name={opponent}
            race={race}
            weight={weights[1]}
            wins={wins[1]}
            onChange={(player2Score) => onChange({ ...game, player2Score }, 'them')}
        />
        <CenterLine />
        <Half
            accent="primary"
            balls={game.player1Score}
            breaks={breaker === 1}
            name="You"
            race={race}
            weight={weights[0]}
            wins={wins[0]}
            onChange={(player1Score) => onChange({ ...game, player1Score }, 'you')}
        />
        {note && <CenterNote>{note}</CenterNote>}
    </Board>
)
