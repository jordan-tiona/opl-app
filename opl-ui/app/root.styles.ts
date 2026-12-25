import LinearProgress from '@mui/material/LinearProgress'
import { styled } from '@mui/material/styles'

/** At the top of the screen, over everything on the page */
export const LoadingBar = styled(LinearProgress)(({ theme }) => ({
    position: 'fixed',
    top: 0,
    right: 0,
    left: 0,
    zIndex: theme.zIndex.drawer + 2,
    height: 3,
}))

export const ErrorPage = styled('main')(({ theme }) => ({
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100dvh',
    padding: theme.spacing(3),
    textAlign: 'center',
}))

export const ErrorActions = styled('div')(({ theme }) => ({
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: theme.spacing(1.5),
}))

/** Where it broke, only while developing */
export const ErrorStack = styled('pre')(({ theme }) => ({
    width: '100%',
    margin: theme.spacing(4, 0, 0),
    padding: theme.spacing(2),
    overflow: 'auto',
    backgroundColor: theme.palette.background.paper,
    textAlign: 'left',
}))
