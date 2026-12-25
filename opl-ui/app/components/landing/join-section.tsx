import { Typography } from '@mui/material'

import { ClockIcon } from '~/components/icons'
import { JOIN_OPEN } from '~/lib'

import { JoinForm } from './join-form'
import { Notice } from './join-form.styles'
import { JoinLayout, JoinPanel, JoinText, JoinTitle } from './join-section.styles'

export const JOIN_HEADING_ID = 'join-heading'

/** Signing up, or that it's closed. The end of the landing page, and all of /join. */
export const JoinSection: React.FC<{ heading?: 'h1' | 'h2' }> = ({ heading = 'h2' }) => (
    <JoinPanel aria-labelledby={JOIN_HEADING_ID}>
        <JoinLayout>
            <div>
                <JoinTitle as={heading} id={JOIN_HEADING_ID} tabIndex={-1}>
                    Join the league
                </JoinTitle>
                {JOIN_OPEN && (
                    <JoinText>Send your details and we&apos;ll be in touch.</JoinText>
                )}
            </div>
            {JOIN_OPEN ? (
                <JoinForm />
            ) : (
                <Notice>
                    <ClockIcon />
                    <Typography fontWeight={600}>
                        Registration is currently closed. Please check back later.
                    </Typography>
                </Notice>
            )}
        </JoinLayout>
    </JoinPanel>
)
