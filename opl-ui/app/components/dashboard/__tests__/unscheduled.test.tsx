import { renderWithProviders, screen } from '~/test'

import { Unscheduled } from '../unscheduled'

describe('Unscheduled', () => {
    it('shows nothing when everyone has matches', () => {
        renderWithProviders(<Unscheduled groups={[]} />)

        expect(screen.queryByRole('heading')).not.toBeInTheDocument()
    })

    it('names the players, and links to the session to schedule them', () => {
        renderWithProviders(
            <Unscheduled
                groups={[
                    {
                        session_id: 3,
                        session_name: 'Spring 2027',
                        division_id: 4,
                        division_name: 'Monday League',
                        player_names: ['Kim Late', 'Lee Later'],
                    },
                ]}
            />,
        )

        expect(screen.getByRole('heading', { name: 'Kim Late, Lee Later' })).toBeInTheDocument()
        expect(screen.getByText('Monday League · Spring 2027')).toBeInTheDocument()
        expect(screen.getByRole('link', { name: /^Go to Spring 2027/ })).toHaveAttribute(
            'href',
            '/sessions/3',
        )
    })
})
