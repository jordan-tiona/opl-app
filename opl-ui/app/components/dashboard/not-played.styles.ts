import { styled } from '@mui/material/styles'

/** Side by side, or under each other where they don't fit */
export const CaseButtons = styled('div')(({ theme }) => ({
    display: 'flex',
    flexWrap: 'wrap',
    gap: theme.spacing(1),
    '& > *': { flex: '1 1 150px' },
}))
