import { alpha, createTheme } from '@mui/material/styles'

/** For blue text. The primary blue is too dark to read on the dark background. */
export const lightBlue = '#8a9bd6'

export const theme = createTheme({
    palette: {
        mode: 'dark',
        primary: {
            main: '#3d4570',
            light: '#5c6490',
            dark: '#2b3155',
        },
        secondary: {
            main: '#998888',
            light: '#bfb8ad',
            dark: '#6e6060',
        },
        background: {
            default: '#14080e',
            paper: '#221520',
        },
        text: {
            primary: '#eadeda',
            secondary: '#998888',
        },
    },
    typography: {
        fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
        h1: {
            fontSize: '2.5rem',
            fontWeight: 600,
        },
        h2: {
            fontSize: '2rem',
            fontWeight: 600,
        },
        h3: {
            fontSize: '1.5rem',
            fontWeight: 600,
        },
        h4: {
            fontSize: '1.25rem',
            fontWeight: 600,
        },
    },
    components: {
        MuiButton: {
            styleOverrides: {
                root: {
                    textTransform: 'none',
                    borderRadius: 8,
                    '&.MuiButton-text': {
                        color: '#bfb8ad',
                    },
                    variants: [
                        {
                            props: { variant: 'outlined', color: 'primary' },
                            style: {
                                color: lightBlue,
                                borderColor: alpha(lightBlue, 0.5),
                                '&:hover': {
                                    borderColor: lightBlue,
                                    backgroundColor: alpha(lightBlue, 0.08),
                                },
                            },
                        },
                    ],
                },
            },
        },
        MuiChip: {
            styleOverrides: {
                root: {
                    variants: [
                        {
                            props: { variant: 'outlined', color: 'primary' },
                            style: { color: lightBlue, borderColor: alpha(lightBlue, 0.7) },
                        },
                    ],
                },
            },
        },
        MuiCard: {
            styleOverrides: {
                root: {
                    borderRadius: 12,
                    boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
                    backgroundImage: 'none',
                },
            },
        },
        MuiDrawer: {
            styleOverrides: {
                paper: {
                    borderRight: 'none',
                    boxShadow: '2px 0 12px rgba(0,0,0,0.3)',
                    backgroundImage: 'none',
                },
            },
        },
        MuiAppBar: {
            styleOverrides: {
                root: {
                    backgroundImage: 'none',
                },
            },
        },
        MuiLink: {
            styleOverrides: {
                root: {
                    color: lightBlue,
                },
            },
        },
        MuiPaper: {
            styleOverrides: {
                root: {
                    backgroundImage: 'none',
                },
            },
        },
    },
})
