import { Box, ButtonBase, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router'

import { LogoutIcon } from '~/components/icons'
import { menuRowSx, playerNavigation } from '~/components/layout'
import { AccountForm, PlayerPage } from '~/components/profile'
import { useAuth } from '~/lib'

/** A player's details and settings. On a phone, also the pages the tabs have no room for. */
export const AccountPage: React.FC = () => {
    const { user, logout } = useAuth()

    return (
        <>
            <Typography component="h1" sx={{ mb: 2.5 }} variant="h4">
                Your Account
            </Typography>
            <PlayerPage>
                {/* The key starts the form over with what was saved */}
                {({ player }) => <AccountForm key={JSON.stringify(player)} player={player} />}
            </PlayerPage>
            {/* Outside the player's part, so someone without a player can still sign out. Admins
                have these in their own menu. */}
            {!user?.is_admin && (
                <Box aria-label="More pages" component="nav" sx={{ display: { md: 'none' }, mt: 4 }}>
                    {playerNavigation.more.map((item) => (
                        <ButtonBase
                            component={RouterLink}
                            key={item.path}
                            sx={menuRowSx}
                            to={item.path}
                        >
                            <item.icon />
                            {item.label}
                        </ButtonBase>
                    ))}
                    <ButtonBase sx={menuRowSx} onClick={logout}>
                        <LogoutIcon />
                        Sign Out
                    </ButtonBase>
                </Box>
            )}
        </>
    )
}

export default AccountPage
