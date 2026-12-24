import { Box } from '@mui/material'

import { JoinSection } from '~/components/landing'
import { pageMeta } from '~/lib'

import type { Route } from './+types/join'

export const meta: Route.MetaFunction = () => pageMeta('Join CSOPL')

export const JoinPage: React.FC = () => (
    <Box sx={{ pt: { xs: 2, md: 4 } }}>
        <JoinSection heading="h1" />
    </Box>
)

export default JoinPage
