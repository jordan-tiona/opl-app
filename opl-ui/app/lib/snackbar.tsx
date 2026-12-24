import Alert from '@mui/material/Alert'
import Snackbar from '@mui/material/Snackbar'
import { createContext, useCallback, useContext, useState } from 'react'

type Severity = 'success' | 'error' | 'info'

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

    const showSnackbar = useCallback((message: string, severity: Severity) => {
        setMessage(message)
        setSeverity(severity)
        setOpen(true)
    }, [])

    return (
        <SnackbarContext.Provider value={{ showSnackbar }}>
            {children}
            <Snackbar
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                autoHideDuration={4000}
                open={open}
                sx={{ mb: 'var(--bottom-tabs-height, 0px)' }}
                onClose={() => setOpen(false)}
            >
                <Alert severity={severity} variant="filled" onClose={() => setOpen(false)}>
                    {message}
                </Alert>
            </Snackbar>
        </SnackbarContext.Provider>
    )
}
