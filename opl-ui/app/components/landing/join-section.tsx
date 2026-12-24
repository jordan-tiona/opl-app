import { Schedule as ScheduleIcon } from '@mui/icons-material'
import { Box, Typography } from '@mui/material'

import { JOIN_OPEN } from '~/lib'

import { JoinForm } from './join-form'

export const JOIN_HEADING_ID = 'join-heading'

/** Signing up, or that it's closed. The end of the landing page, and all of /join. */
export const JoinSection: React.FC<{ heading?: 'h1' | 'h2' }> = ({ heading = 'h2' }) => (
    <Box
        aria-labelledby={JOIN_HEADING_ID}
        component="section"
        sx={{
            bgcolor: 'background.paper',
            borderTop: '6px solid',
            borderColor: 'primary.main',
            py: { xs: 4.5, md: 8 },
        }}
    >
        <Box
            sx={{
                display: 'grid',
                gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '1fr 1.1fr' },
                gap: { xs: 2.5, md: 7 },
                alignItems: 'start',
                maxWidth: 1120,
                mx: 'auto',
                px: { xs: 2, md: 4 },
            }}
        >
            <div>
                <Typography
                    component={heading}
                    id={JOIN_HEADING_ID}
                    sx={{
                        fontSize: { xs: 'clamp(2.5rem, 11vw, 4rem)', md: '4rem' },
                        lineHeight: 0.92,
                        outline: 'none',
                    }}
                    tabIndex={-1}
                    variant="h2"
                >
                    Join the league
                </Typography>
                {JOIN_OPEN && (
                    <Typography sx={{ mt: 1.75, fontSize: '1.15rem' }}>
                        Send your details and we&apos;ll be in touch.
                    </Typography>
                )}
            </div>
            {JOIN_OPEN ? (
                <JoinForm />
            ) : (
                <Box
                    sx={{
                        display: 'flex',
                        gap: 1.5,
                        maxWidth: 520,
                        p: 2.25,
                        borderRadius: 4,
                        bgcolor: 'background.raised',
                    }}
                >
                    <ScheduleIcon />
                    <Typography fontWeight={600}>
                        Registration is currently closed. Please check back later.
                    </Typography>
                </Box>
            )}
        </Box>
    </Box>
)
