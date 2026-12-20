import type { MetaDescriptor } from 'react-router'

const DESCRIPTION =
    'A weekly one-pocket league in Colorado Springs. Every match is weighted by rating, and the top players are invited to a tournament at the end of the session.'

/** The browser tab title, and what shows when a link to the page is shared. */
export const pageMeta = (title: string): MetaDescriptor[] => [
    { title },
    { name: 'description', content: DESCRIPTION },
    { property: 'og:title', content: title },
    { property: 'og:description', content: DESCRIPTION },
    { property: 'og:type', content: 'website' },
    { property: 'og:image', content: 'https://www.csopl.com/img/link-preview.png' },
    { name: 'twitter:card', content: 'summary_large_image' },
]
