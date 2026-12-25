import { jest } from '@jest/globals'

const update = jest.fn<(input: unknown) => Promise<unknown>>()

jest.unstable_mockModule('~/lib/react-query', () => ({
    useDivisions: () => ({ data: [] }),
    useUpdatePlayer: () => ({ mutateAsync: update, isPending: false }),
    useAddPlayerToDivision: () => ({ isPending: false }),
    useRemovePlayerFromDivision: () => ({ isPending: false }),
}))

// Imported after the mock, so they get the mocked hooks
const { PlayerForm } = await import('../player-form')
const { createPlayer, renderWithProviders, screen, userEvent, waitFor } = await import('~/test')

const player = createPlayer({ player_id: 4, last_name: 'Keller', phone: '719-555-0100', rating: 600 })
const onDone = jest.fn()
const form = (rating = 600) => (
    <PlayerForm divisions={[]} player={{ ...player, rating }} onDone={onDone} />
)
const save = () => userEvent.click(screen.getByRole('button', { name: 'Save' }))

const retype = async (label: string, value: string) => {
    await userEvent.clear(screen.getByLabelText(label))
    await userEvent.type(screen.getByLabelText(label), value)
}

describe('PlayerForm', () => {
    beforeEach(() => {
        update.mockReset()
        update.mockResolvedValue({})
        onDone.mockReset()
    })

    it("sends only what was changed, so it can't undo a rating that changed since", async () => {
        const { rerender } = renderWithProviders(form())

        expect(screen.getByLabelText('Phone')).toHaveValue('(719) 555-0100')
        await retype('Phone', '7195550199')
        // A match was finished while the form was open
        rerender(form(612))
        expect(screen.getByLabelText('Rating')).toHaveValue(612)
        await save()

        expect(update).toHaveBeenCalledWith({ id: 4, data: { phone: '(719) 555-0199' } })
        await waitFor(() => expect(onDone).toHaveBeenCalled())
    })

    it('sends a new rating, and an email setting that was turned off', async () => {
        renderWithProviders(form())
        await retype('Rating', '650')
        await userEvent.click(screen.getByLabelText('Match reminders'))
        await save()

        expect(update).toHaveBeenCalledWith({
            id: 4,
            data: { rating: 650, match_reminders: false },
        })
    })

    it('sends nothing for a change that was taken back', async () => {
        renderWithProviders(form())
        await retype('Last Name', 'Kellar')
        await retype('Last Name', 'Keller')
        await save()

        await waitFor(() => expect(onDone).toHaveBeenCalled())
        expect(update).not.toHaveBeenCalled()
    })
})
