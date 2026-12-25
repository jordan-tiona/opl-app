import { jest } from '@jest/globals'

const mockMutateAsync = jest.fn<(data: unknown) => Promise<unknown>>()
const mockAddPlayerMutateAsync = jest.fn()
const mockWelcomeMutateAsync = jest.fn<(id: number) => Promise<unknown>>()

jest.unstable_mockModule('~/lib/react-query', () => ({
    useCreatePlayer: () => ({ mutateAsync: mockMutateAsync, isPending: false }),
    useAddPlayerToDivision: () => ({ mutateAsync: mockAddPlayerMutateAsync, isPending: false }),
    useWelcomePlayer: () => ({ mutateAsync: mockWelcomeMutateAsync, isPending: false }),
}))

// Imported after the mock, so they get the mocked hooks
const { AddPlayerDialog } = await import('../add-player-dialog')
const { renderWithProviders, screen, userEvent, waitFor } = await import('~/test')

describe('AddPlayerDialog', () => {
    const defaultProps = {
        onClose: jest.fn(),
    }

    beforeEach(() => {
        jest.clearAllMocks()
    })

    it('renders the dialog title and form fields', () => {
        renderWithProviders(<AddPlayerDialog {...defaultProps} />)

        expect(screen.getByText('Add New Player')).toBeInTheDocument()
        expect(screen.getByLabelText(/first name/i)).toBeInTheDocument()
        expect(screen.getByLabelText(/last name/i)).toBeInTheDocument()
        expect(screen.getByRole('textbox', { name: /email/i })).toBeInTheDocument()
        expect(screen.getByLabelText(/phone/i)).toBeInTheDocument()
        expect(screen.getByLabelText(/starting rating/i)).toBeInTheDocument()
    })

    it('disables submit button when required fields are empty', () => {
        renderWithProviders(<AddPlayerDialog {...defaultProps} />)

        const submitButton = screen.getByRole('button', { name: /create player/i })

        expect(submitButton).toBeDisabled()
    })

    it('formats the phone number as it is typed', async () => {
        renderWithProviders(<AddPlayerDialog {...defaultProps} />)
        const phone = screen.getByRole('textbox', { name: /Phone/ })

        await userEvent.type(phone, '71955')
        expect(phone).toHaveValue('(719) 55')
        await userEvent.type(phone, '50100')
        expect(phone).toHaveValue('(719) 555-0100')
        await userEvent.type(phone, '{Backspace}{Backspace}{Backspace}{Backspace}{Backspace}')
        expect(phone).toHaveValue('(719) 55')
    })

    it('calls onClose when cancel button is clicked', () => {
        const onClose = jest.fn()

        renderWithProviders(<AddPlayerDialog {...defaultProps} onClose={onClose} />)
        screen.getByRole('button', { name: /cancel/i }).click()

        expect(onClose).toHaveBeenCalledTimes(1)
    })

    describe('welcome email', () => {
        const welcomeSwitch = () => screen.getByRole('switch', { name: 'Send them a welcome email' })

        const fill = async (email: string) => {
            await userEvent.type(screen.getByRole('textbox', { name: /First Name/ }), 'Ann')
            await userEvent.type(screen.getByRole('textbox', { name: /Last Name/ }), 'Lee')

            if (email) {
                await userEvent.type(screen.getByRole('textbox', { name: /Email/ }), email)
            }
        }

        const create = () => userEvent.click(screen.getByRole('button', { name: 'Create Player' }))

        beforeEach(() => {
            mockMutateAsync.mockResolvedValue({ player_id: 7 })
            mockWelcomeMutateAsync.mockResolvedValue({})
        })

        it('is sent to the new player', async () => {
            renderWithProviders(<AddPlayerDialog {...defaultProps} />)
            await fill('ann@example.com')
            await create()

            expect(await screen.findByText('Player created and welcome email sent')).toBeInTheDocument()
            expect(mockWelcomeMutateAsync).toHaveBeenCalledWith(7)
        })

        it('can be turned off', async () => {
            renderWithProviders(<AddPlayerDialog {...defaultProps} />)
            await fill('ann@example.com')
            await userEvent.click(welcomeSwitch())
            await create()

            expect(await screen.findByText('Player created')).toBeInTheDocument()
            expect(mockWelcomeMutateAsync).not.toHaveBeenCalled()
        })

        it('needs an email address', async () => {
            renderWithProviders(<AddPlayerDialog {...defaultProps} />)
            await fill('')
            expect(welcomeSwitch()).toBeDisabled()
            await create()

            expect(await screen.findByText('Player created')).toBeInTheDocument()
            expect(mockWelcomeMutateAsync).not.toHaveBeenCalled()
        })

        it('says so if it fails, and that the player was still created', async () => {
            mockWelcomeMutateAsync.mockRejectedValue(new Error('No luck'))
            const onClose = jest.fn()

            renderWithProviders(<AddPlayerDialog {...defaultProps} onClose={onClose} />)
            await fill('ann@example.com')
            await create()

            expect(
                await screen.findByText("Player created, but the welcome email wasn't sent: No luck"),
            ).toBeInTheDocument()
            await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
        })
    })
})
