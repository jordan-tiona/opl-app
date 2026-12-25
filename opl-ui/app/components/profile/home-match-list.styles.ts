import { Link } from '@mui/material'
import { styled } from '@mui/material/styles'

export const ListHeader = styled('div')(({ theme }) => ({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    marginBottom: theme.spacing(0.5),
}))

export const SeeAll = styled(Link)(({ theme }) => ({
    display: 'inline-flex',
    alignItems: 'center',
    padding: theme.spacing(1.25, 0),
    fontWeight: 700,
})) as typeof Link

export const Done = styled('span')(({ theme }) => ({
    ...theme.typography.body2,
    display: 'inline-flex',
    alignItems: 'center',
    gap: theme.spacing(0.5),
    paddingRight: theme.spacing(0.5),
    color: theme.palette.success.main,
}))
