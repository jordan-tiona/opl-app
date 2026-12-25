import { Typography } from '@mui/material'

import { AccountForm, PlayerPage } from '~/components/profile'

/** A player's details and settings. */
export const AccountPage: React.FC = () => (
    <>
        <Typography component="h1" sx={{ mb: 2.5 }} variant="h4">
            Your Account
        </Typography>
        <PlayerPage>
            {/* The key starts the form over with what was saved */}
            {({ player }) => <AccountForm key={JSON.stringify(player)} player={player} />}
        </PlayerPage>
    </>
)

export default AccountPage
