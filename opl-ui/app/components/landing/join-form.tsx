import {
    Box,
    Button,
    FormControl,
    FormHelperText,
    FormLabel,
    GlobalStyles,
    Link,
    OutlinedInput,
    Typography,
} from '@mui/material'
import { useCallback, useEffect, useRef, useState } from 'react'
import { GoogleReCaptchaProvider, useGoogleReCaptcha } from 'react-google-recaptcha-v3'
import { Link as RouterLink } from 'react-router'

import { CheckCircleIcon } from '~/components/icons'
import { api, DEMO_MODE, env, formatPhoneInput, useOnScreen, useSnackbar } from '~/lib'

type ExecuteRecaptcha = ReturnType<typeof useGoogleReCaptcha>['executeRecaptcha']

/** Passes Google's check out to the form, which is there before Google's script is. */
const RecaptchaReady: React.FC<{ onReady: (execute: ExecuteRecaptcha) => void }> = ({ onReady }) => {
    const { executeRecaptcha } = useGoogleReCaptcha()

    useEffect(() => onReady(executeRecaptcha), [executeRecaptcha, onReady])

    return null
}

const FIELDS = [
    {
        name: 'name',
        label: 'Name',
        type: 'text',
        autoComplete: 'name',
        error: 'Enter your name',
        hint: undefined,
    },
    {
        name: 'email',
        label: 'Google account email',
        type: 'email',
        autoComplete: 'email',
        error: 'Enter a valid email, like name@gmail.com',
        hint: "You'll sign in to the app with this Google account.",
    },
    {
        name: 'phone',
        label: 'Phone number',
        type: 'tel',
        autoComplete: 'tel',
        error: 'Enter your phone number',
        hint: undefined,
    },
] as const

type FieldName = (typeof FIELDS)[number]['name']

const isValid = (name: FieldName, value: string): boolean =>
    name === 'email' ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) : !!value.trim()

export const JoinForm: React.FC = () => {
    const [values, setValues] = useState<Record<FieldName, string>>({ name: '', email: '', phone: '' })
    const [invalid, setInvalid] = useState<FieldName[]>([])
    const [submitting, setSubmitting] = useState(false)
    const [submitted, setSubmitted] = useState(false)
    const [execute, setExecute] = useState<{ recaptcha: ExecuteRecaptcha }>()
    const [loadRecaptcha, setLoadRecaptcha] = useState(false)
    const formRef = useRef<HTMLFormElement>(null)
    const { showSnackbar } = useSnackbar()

    // Google's script is big, so visitors who never get near the form don't load it
    const near = useOnScreen(formRef, '800px')

    if (near && !loadRecaptcha && !DEMO_MODE) {
        setLoadRecaptcha(true)
    }

    // An effect in RecaptchaReady depends on it
    const handleReady = useCallback(
        (recaptcha: ExecuteRecaptcha) => setExecute({ recaptcha }),
        [],
    )

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        const bad = FIELDS.map(({ name }) => name).filter((name) => !isValid(name, values[name]))

        setInvalid(bad)

        if (bad.length > 0) {
            formRef.current?.querySelector<HTMLInputElement>(`[name="${bad[0]}"]`)?.focus()

            return
        }

        if (DEMO_MODE) {
            showSnackbar('Join form is disabled in demo mode', 'info')

            return
        }

        if (!execute?.recaptcha) {
            showSnackbar('reCAPTCHA not ready, please try again', 'error')

            return
        }

        setSubmitting(true)
        try {
            const recaptchaToken = await execute.recaptcha('join')

            await api.join.submit({
                name: values.name.trim(),
                email: values.email.trim(),
                phone: values.phone.trim(),
                recaptchaToken,
            })
            setSubmitted(true)
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Submission failed', 'error')
        } finally {
            setSubmitting(false)
        }
    }

    if (submitted) {
        return (
            <Box
                ref={(el: HTMLElement | null) => el?.focus()}
                role="status"
                sx={{
                    display: 'flex',
                    gap: 1.5,
                    maxWidth: 520,
                    p: 2.25,
                    borderRadius: 4,
                    bgcolor: 'background.raised',
                    outline: 'none',
                }}
                tabIndex={-1}
            >
                <CheckCircleIcon color="success" />
                <Typography fontWeight={600}>
                    Thanks for signing up! We&apos;ll be in touch soon.
                </Typography>
            </Box>
        )
    }

    return (
        <Box
            noValidate
            component="form"
            ref={formRef}
            sx={{ display: 'flex', flexDirection: 'column', gap: 2.25, maxWidth: 520 }}
            onSubmit={handleSubmit}
        >
            {loadRecaptcha && (
                <GoogleReCaptchaProvider reCaptchaKey={env.VITE_RECAPTCHA_SITE_KEY!}>
                    {/* Google allows this as long as the form says what the badge would */}
                    <GlobalStyles styles={{ '.grecaptcha-badge': { visibility: 'hidden' } }} />
                    <RecaptchaReady onReady={handleReady} />
                </GoogleReCaptchaProvider>
            )}

            {FIELDS.map(({ name, label, type, autoComplete, error, hint }) => {
                const isInvalid = invalid.includes(name)

                return (
                    <FormControl error={isInvalid} key={name}>
                        <FormLabel
                            htmlFor={`join-${name}`}
                            sx={{ mb: 0.75, fontWeight: 600, '&, &.Mui-focused': { color: 'text.primary' } }}
                        >
                            {label}
                        </FormLabel>
                        <OutlinedInput
                            autoComplete={autoComplete}
                            id={`join-${name}`}
                            inputProps={{ 'aria-describedby': `join-${name}-text`, 'aria-required': true }}
                            name={name}
                            sx={{ bgcolor: 'background.default' }}
                            type={type}
                            value={values[name]}
                            onChange={(e) => {
                                const value =
                                    name === 'phone' ? formatPhoneInput(e.target) : e.target.value

                                setValues({ ...values, [name]: value })
                                setInvalid(invalid.filter((n) => n !== name))
                            }}
                        />
                        <FormHelperText id={`join-${name}-text`} sx={{ mx: 0, fontSize: '0.95rem' }}>
                            {isInvalid ? error : hint}
                        </FormHelperText>
                    </FormControl>
                )
            })}

            <Button disabled={submitting} size="hero" type="submit" variant="contained">
                {submitting ? 'Sending...' : 'Join the League'}
            </Button>

            <Typography color="text.secondary">
                You&apos;ll get emails about your matches, and you can turn them off at any time. By
                joining you agree to the{' '}
                <Link component={RouterLink} to="/about">
                    league rules
                </Link>
                .
            </Typography>
            {!DEMO_MODE && (
                <Typography color="text.secondary" variant="body2">
                    This site is protected by reCAPTCHA and the Google{' '}
                    <Link href="https://policies.google.com/privacy">Privacy Policy</Link> and{' '}
                    <Link href="https://policies.google.com/terms">Terms of Service</Link> apply.
                </Typography>
            )}
        </Box>
    )
}
