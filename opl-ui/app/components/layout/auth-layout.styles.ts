import { styled } from '@mui/material/styles'

/** While the user is being loaded */
export const Starting = styled('div')(({ theme }) => ({
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing(2),
    minHeight: '100vh',
}))

/** The sidebar, and the page next to it */
export const Frame = styled('div')({ display: 'flex' })

export const Page = styled('div')(({ theme }) => ({
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    minWidth: 0,
    minHeight: '100dvh',
    // The scoreboard covers these on a phone, so Tab shouldn't reach them
    [theme.breakpoints.down('md')]: {
        '&:has([data-scoreboard]) > header, &:has([data-scoreboard]) > nav': {
            visibility: 'hidden',
        },
    },
}))

/** Only on a phone, where there's no sidebar with the logo */
export const PhoneHeader = styled('header')(({ theme }) => ({
    display: 'flex',
    alignItems: 'center',
    minHeight: 56,
    padding: theme.spacing(1, 2, 0),
    [theme.breakpoints.up('md')]: { display: 'none' },
}))

export const Logo = styled('img')({ height: 40 })

export const Content = styled('main')(({ theme }) => ({
    flexGrow: 1,
    padding: theme.spacing(2),
    [theme.breakpoints.up('md')]: { padding: theme.spacing(3) },
}))
