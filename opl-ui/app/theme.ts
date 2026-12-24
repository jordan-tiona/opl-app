import { alpha, createTheme } from '@mui/material/styles'
import { createElement } from 'react'

import {
    CheckCircleIcon,
    CloseIcon,
    ErrorIcon,
    ExpandMoreIcon,
    InfoIcon,
    WarningIcon,
} from '~/components/icons'

declare module '@mui/material/Button' {
    interface ButtonPropsSizeOverrides {
        /** The one thing to do on a page */
        hero: true
    }
}

declare module '@mui/material/styles' {
    interface TypeBackground {
        /** The sidebar and top bars */
        nav: string
        /** Something raised above a card, or the selected item in a list */
        raised: string
    }
}

const ink = '#05070d'
const text = '#f8fafc'
const muted = '#a6b2c9'
const gold = '#f6bb2f'
const panel = '#0d1220'
const raised = '#151c30'
const border = '#28324d'
/** Around things you can press or type in, which need to stand out more than a card's edge */
const edge = '#66759a'

const condensed = '"Barlow Condensed", "Barlow Condensed Fallback", "Barlow", "Roboto", "Helvetica", "Arial", sans-serif'
const heading = { fontFamily: condensed, fontWeight: 800, lineHeight: 1.1, textTransform: 'uppercase' } as const

const neutralOutline = {
    color: text,
    borderColor: edge,
    '&:hover': { borderColor: text, backgroundColor: alpha(text, 0.06) },
}

/** First, second and third place in the standings */
export const medalColors = [
    { bgcolor: gold, color: ink },
    { bgcolor: '#d5dcea', color: ink },
    { bgcolor: '#cd8b57', color: ink },
]

export const theme = createTheme({
    // Lets app.css use the palette, as var(--mui-palette-...)
    cssVariables: true,
    palette: {
        mode: 'dark',
        primary: { main: gold, light: '#ffd36b', dark: '#dba11c', contrastText: ink },
        secondary: { main: muted, light: '#cbd4e4', dark: edge, contrastText: ink },
        info: { main: '#4cc9f0', contrastText: ink },
        success: { main: '#4ade80', contrastText: ink },
        warning: { main: '#ff9f5a', contrastText: ink },
        error: { main: '#ff7070', contrastText: ink },
        background: { default: ink, paper: panel, nav: '#080b14', raised },
        text: { primary: text, secondary: muted },
        divider: border,
    },
    typography: {
        fontFamily: '"Barlow", "Roboto", "Helvetica", "Arial", sans-serif',
        h1: { ...heading, fontSize: '3rem' },
        h2: { ...heading, fontSize: '2.5rem' },
        h3: { ...heading, fontSize: '2.25rem' },
        h4: { ...heading, fontSize: '2rem' },
        h5: { ...heading, fontSize: '1.6rem' },
        h6: { fontSize: '1.2rem', fontWeight: 700, lineHeight: 1.3 },
        subtitle1: { fontWeight: 600 },
        body2: { fontSize: '0.9375rem' },
        button: { fontWeight: 700, textTransform: 'none' },
    },
    components: {
        // The icons MUI draws itself, from the same set as the rest
        MuiAlert: {
            defaultProps: {
                iconMapping: {
                    error: createElement(ErrorIcon, { fontSize: 'inherit' }),
                    info: createElement(InfoIcon, { fontSize: 'inherit' }),
                    success: createElement(CheckCircleIcon, { fontSize: 'inherit' }),
                    warning: createElement(WarningIcon, { fontSize: 'inherit' }),
                },
                slots: { closeIcon: CloseIcon },
            },
        },
        MuiAutocomplete: {
            defaultProps: {
                clearIcon: createElement(CloseIcon, { fontSize: 'small' }),
                popupIcon: createElement(ExpandMoreIcon),
            },
        },
        MuiSelect: { defaultProps: { IconComponent: ExpandMoreIcon } },
        MuiCssBaseline: {
            styleOverrides: {
                'strong, b': { fontWeight: 700 },
            },
        },
        MuiButtonBase: {
            styleOverrides: {
                root: {
                    '&.Mui-focusVisible': { outline: `3px solid ${text}`, outlineOffset: 2 },
                },
            },
        },
        MuiButton: {
            defaultProps: { disableElevation: true },
            styleOverrides: {
                root: {
                    borderRadius: 12,
                    variants: [
                        { props: { variant: 'outlined' }, style: { borderWidth: 2 } },
                        { props: { variant: 'outlined', color: 'primary' }, style: neutralOutline },
                        { props: { variant: 'outlined', color: 'secondary' }, style: neutralOutline },
                        { props: { variant: 'text', color: 'primary' }, style: { color: text } },
                        {
                            props: { size: 'large' },
                            style: { minHeight: 56, borderRadius: 16, fontSize: '1.1rem' },
                        },
                        {
                            props: { size: 'hero' },
                            style: {
                                minHeight: 76,
                                padding: '0 24px',
                                borderRadius: 20,
                                fontFamily: condensed,
                                fontSize: '1.6rem',
                                fontWeight: 800,
                                letterSpacing: '0.03em',
                                lineHeight: 1.1,
                                textAlign: 'center',
                                textTransform: 'uppercase',
                            },
                        },
                    ],
                },
            },
        },
        MuiPaper: {
            styleOverrides: {
                root: {
                    backgroundImage: 'none',
                    variants: [
                        {
                            // Cards and tables: a thin edge instead of a shadow
                            props: ({ elevation, square, variant }) =>
                                elevation === 1 && !square && variant !== 'outlined',
                            style: { border: `1px solid ${border}`, boxShadow: 'none' },
                        },
                    ],
                },
                rounded: { borderRadius: 16 },
            },
        },
        MuiAccordion: {
            styleOverrides: {
                root: {
                    '&:first-of-type': { borderTopLeftRadius: 16, borderTopRightRadius: 16 },
                    '&:last-of-type': { borderBottomLeftRadius: 16, borderBottomRightRadius: 16 },
                },
            },
        },
        MuiDialog: {
            styleOverrides: {
                paper: { border: `1px solid ${border}`, borderRadius: 24 },
                paperFullScreen: { border: 0, borderRadius: 0 },
            },
        },
        MuiDrawer: {
            styleOverrides: {
                paper: { borderRight: `1px solid ${border}` },
            },
        },
        MuiAppBar: {
            styleOverrides: {
                root: { borderBottom: `1px solid ${border}`, boxShadow: 'none' },
            },
        },
        MuiOutlinedInput: {
            styleOverrides: {
                root: { borderRadius: 12 },
                notchedOutline: { borderColor: edge },
            },
        },
        MuiTableCell: {
            styleOverrides: {
                root: { borderBottomColor: border },
                head: { color: muted, fontWeight: 600 },
            },
        },
        MuiChip: {
            styleOverrides: {
                label: { fontWeight: 600 },
            },
        },
        MuiTab: {
            styleOverrides: {
                root: { fontSize: '1rem' },
            },
        },
        MuiLink: {
            styleOverrides: {
                root: { color: text, textDecorationColor: 'currentColor', textUnderlineOffset: 3 },
            },
        },
    },
})
