import { styled } from '@mui/material/styles'

export const UnreadBadge = styled('span')(({ theme }) => ({
    minWidth: 20,
    height: 20,
    padding: '0 5px',
    borderRadius: 10,
    backgroundColor: theme.palette.error.main,
    color: theme.palette.error.contrastText,
    fontSize: '0.8rem',
    fontWeight: 700,
    lineHeight: '20px',
    textAlign: 'center',
}))
