import { jest } from '@jest/globals'
import { fireEvent } from '@testing-library/react'

import { useSnackbar } from '~/lib/snackbar'
import { act, renderWithProviders, screen } from '~/test'

const Buttons: React.FC = () => {
    const { showSnackbar } = useSnackbar()

    return (
        <>
            <button onClick={() => showSnackbar('Changes saved', 'success')}>Save</button>
            <button onClick={() => showSnackbar('Failed to save', 'error')}>Fail</button>
        </>
    )
}

const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const wait = (ms: number) => act(() => jest.advanceTimersByTime(ms))

// Long enough for it to fade out
const FADE_MS = 500

beforeEach(() => {
    jest.useFakeTimers()
    renderWithProviders(<Buttons />)
})

afterEach(() => {
    jest.useRealTimers()
})

it('hides a success message after 4 seconds', () => {
    press('Save')
    wait(3900)
    expect(screen.getByText('Changes saved')).toBeInTheDocument()

    wait(100)
    wait(FADE_MS)
    expect(screen.queryByText('Changes saved')).not.toBeInTheDocument()
})

it('keeps an error up for 8 seconds', () => {
    press('Fail')
    wait(7900)
    expect(screen.getByText('Failed to save')).toBeInTheDocument()

    wait(100)
    wait(FADE_MS)
    expect(screen.queryByText('Failed to save')).not.toBeInTheDocument()
})

it('stays up when something else is tapped, until it is closed', () => {
    press('Fail')
    wait(1000)
    fireEvent.click(document.body)
    wait(FADE_MS)
    expect(screen.getByText('Failed to save')).toBeInTheDocument()

    press('Close')
    wait(FADE_MS)
    expect(screen.queryByText('Failed to save')).not.toBeInTheDocument()
})

it('gives a second error its full time', () => {
    press('Fail')
    wait(6000)
    press('Fail')
    wait(7900)

    expect(screen.getByText('Failed to save')).toBeInTheDocument()
})
