import Alert from '@mui/material/Alert'
import Snackbar from '@mui/material/Snackbar'
import { createContext, useCallback, useContext, useState } from 'react'

type Severity = 'success' | 'error' | 'info'

const HIDE_AFTER_MS = 4000
/** Errors are longer, and say what to do next */
const HIDE_ERROR_AFTER_MS = 8000

interface SnackbarContextValue {
    showSnackbar: (message: string, severity: Severity) => void
}

const SnackbarContext = createContext<SnackbarContextValue | null>(null)

export const useSnackbar = (): SnackbarContextValue => {
    const ctx = useContext(SnackbarContext)

    if (!ctx) {
        throw new Error('useSnackbar must be used within SnackbarProvider')
    }

    return ctx
}

export const SnackbarProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [open, setOpen] = useState(false)
    const [message, setMessage] = useState('')
    const [severity, setSeverity] = useState<Severity>('success')
    const [count, setCount] = useState(0)

    const showSnackbar = useCallback((message: string, severity: Severity) => {
        setMessage(message)
        setSeverity(severity)
        setOpen(true)
        setCount((prev) => prev + 1)
    }, [])

    return (
        <SnackbarContext.Provider value={{ showSnackbar }}>
            {children}
            <Snackbar
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                autoHideDuration={severity === 'error' ? HIDE_ERROR_AFTER_MS : HIDE_AFTER_MS}
                // A new message gets its full time, not what's left of the last one's
                key={count}
                open={open}
                sx={{ mb: 'var(--bottom-tabs-height, 0px)' }}
                onClose={(_, reason) => {
                    // A tap somewhere else would close it before it's been read
                    if (reason !== 'clickaway') {
                        setOpen(false)
                    }
                }}
            >
                <Alert severity={severity} variant="filled" onClose={() => setOpen(false)}>
                    {message}
                </Alert>
            </Snackbar>
        </SnackbarContext.Provider>
    )
}
