import {
    Alert,
    Box,
    Button,
    Container,
    Divider,
    Paper,
    TextField,
    Typography,
} from '@mui/material'
import { useState } from 'react'
import { GoogleReCaptchaProvider, useGoogleReCaptcha } from 'react-google-recaptcha-v3'

import { api } from '../../lib/api'
import { pageMeta } from '../../lib/meta'
import { useSnackbar } from '../../lib/snackbar'

import type { Route } from './+types/join'

export const meta: Route.MetaFunction = () => pageMeta('Join CSOPL')

const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true'

export const JoinPage: React.FC = () => {
    const [name, setName] = useState('')
    const [email, setEmail] = useState('')
    const [phone, setPhone] = useState('')
    const [submitting, setSubmitting] = useState(false)
    const [submitted, setSubmitted] = useState(false)
    const { executeRecaptcha } = useGoogleReCaptcha()
    const { showSnackbar } = useSnackbar()

    const validate = (): string | null => {
        if (!name.trim()) {return 'Name is required'}

        if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
            {return 'A valid email is required'}

        if (!phone.trim()) {return 'Phone number is required'}

        return null
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        const error = validate()

        if (error) {
            showSnackbar(error, 'error')

            return
        }

        if (DEMO_MODE) {
            showSnackbar('Join form is disabled in demo mode', 'info')

            return
        }

        if (!executeRecaptcha) {
            showSnackbar('reCAPTCHA not ready, please try again', 'error')

            return
        }

        setSubmitting(true)
        try {
            const recaptchaToken = await executeRecaptcha('join')

            await api.join.submit({ name: name.trim(), email: email.trim(), phone: phone.trim(), recaptchaToken })
            setSubmitted(true)
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Submission failed', 'error')
        } finally {
            setSubmitting(false)
        }
    }

    if (submitted) {
        return (
            <Container maxWidth="sm" sx={{ py: { xs: 4, md: 6 } }}>
                <Alert severity="success">Thanks for signing up! We&apos;ll be in touch soon.</Alert>
            </Container>
        )
    }

    return (
        <Container maxWidth="sm" sx={{ py: { xs: 4, md: 6 } }}>
            <Typography
                gutterBottom
                sx={{ fontSize: { xs: '1.75rem', md: '2.5rem' } }}
                variant="h3"
            >
                Join CSOPL
            </Typography>
            <Divider sx={{ mb: 4 }} />

            <Paper sx={{ p: 4 }}>
                <Typography color="text.secondary" sx={{ mb: 3 }} variant="body1">
                    Interested in joining the league? Fill out the form below and we'll be in touch.
                </Typography>

                <Box component="form" sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }} onSubmit={handleSubmit}>
                    <TextField
                        fullWidth
                        required
                        label="Name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                    />
                    <TextField
                        fullWidth
                        required
                        label="Google Account Email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                    />
                    <TextField
                        fullWidth
                        required
                        label="Phone Number"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                    />

                    <Typography color="text.secondary" variant="body2">
                        Once you're added, you'll sign in with your Google account and get emails about
                        your matches. You can turn those off at any time.
                    </Typography>

                    <Button
                        disabled={submitting}
                        size="large"
                        type="submit"
                        variant="contained"
                    >
                        {submitting ? 'Submitting...' : 'Submit'}
                    </Button>
                </Box>
            </Paper>
        </Container>
    )
}

const JoinPageWrapper: React.FC = () => {
    if (DEMO_MODE) {return <JoinPage />}

    return (
        <GoogleReCaptchaProvider reCaptchaKey={import.meta.env.VITE_RECAPTCHA_SITE_KEY}>
            <JoinPage />
        </GoogleReCaptchaProvider>
    )
}

export default JoinPageWrapper
