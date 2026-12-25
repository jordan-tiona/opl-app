import { styled } from '@mui/material/styles'

/** A session the division plays in, and whether it's active */
export const SessionLine = styled('div')(({ theme }) => ({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(1.5),
    padding: theme.spacing(1, 0),
}))
