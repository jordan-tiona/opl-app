import { jest } from '@jest/globals'

jest.unstable_mockModule('~/components/matches', () => ({
    GameRecorder: () => <p>Score form</p>,
    MatchChatButton: () => null,
    NoShowDialog: () => <p>Who missed it</p>,
    SubmittedScores: () => null,
}))

// Imported after the mock, so it gets the mocked parts
const { NotPlayed } = await import('../not-played')
const { createMatch, createPlayer, renderWithProviders, screen, userEvent, within } = await import(
    '~/test'
)

const players = [
    createPlayer({ player_id: 1, first_name: 'Alice', last_name: 'Ames' }),
    createPlayer({ player_id: 2, first_name: 'Bob', last_name: 'Burns' }),
]
const match = createMatch({ match_id: 7, player1_id: 1, player2_id: 2, score_status: null })

describe('NotPlayed', () => {
    it('shows nothing when every match has its score', () => {
        renderWithProviders(<NotPlayed matches={[]} players={players} />)

        expect(screen.queryByRole('heading')).not.toBeInTheDocument()
    })

    it('says whether anyone sent a score', () => {
        renderWithProviders(
            <NotPlayed
                matches={[match, { ...match, match_id: 8, score_status: 'pending' }]}
                players={players}
            />,
        )

        expect(screen.getByRole('heading', { name: 'Missing Scores (2)' })).toBeInTheDocument()

        const [none, one] = screen.getAllByRole('article', { name: 'Alice Ames vs Bob Burns' })

        expect(within(none).getByText('Neither of them has sent a score.')).toBeInTheDocument()
        expect(within(one).getByText(/^One of them has sent a score/)).toBeInTheDocument()
    })

    it('lets the admin enter the score, or say who missed it', async () => {
        renderWithProviders(<NotPlayed matches={[match]} players={players} />)

        await userEvent.click(screen.getByRole('button', { name: /^Enter Score/ }))
        expect(screen.getByText('Score form')).toBeInTheDocument()

        await userEvent.click(screen.getByRole('button', { name: /^Not Played/ }))
        expect(screen.getByText('Who missed it')).toBeInTheDocument()
    })
})
