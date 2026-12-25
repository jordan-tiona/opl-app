import { jest } from '@jest/globals'

import type { Match } from '~/lib'

let matches: Match[]

jest.unstable_mockModule('~/lib/react-query', () => ({
    useAllPlayers: () => ({ data: [createPlayer({ player_id: 2, first_name: 'Dana' })] }),
    useMatchChats: () => ({ data: [] }),
    useMatches: () => ({ data: matches }),
    useSessions: () => ({ data: [] }),
}))

// Imported after the mock, so they get the mocked hooks
const { createMatch, createPlayer, renderWithProviders, screen } = await import('~/test')
const { Inbox } = await import('../inbox')

const renderInbox = (match: Partial<Match>) => {
    matches = [createMatch({ scheduled_date: new Date().toISOString(), ...match })]
    renderWithProviders(<Inbox currentId={null} playerId={1} onOpen={jest.fn()} />)
}

it('suggests picking a time before the match is played', () => {
    renderInbox({})
    expect(screen.getByText('Say hi and pick a time to play')).toBeInTheDocument()
})

it("doesn't once a score was sent", () => {
    renderInbox({ score_status: 'pending' })
    expect(screen.getByText('No messages yet')).toBeInTheDocument()
    expect(screen.queryByText(/pick a time/)).not.toBeInTheDocument()
})
