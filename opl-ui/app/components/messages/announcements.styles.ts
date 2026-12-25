import { ButtonBase } from '@mui/material'
import { styled } from '@mui/material/styles'

export const Announcement = styled('li')(({ theme }) => ({
    overflow: 'hidden',
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: 16,
    backgroundColor: theme.palette.background.paper,
}))

export const AnnouncementButton = styled(ButtonBase)(({ theme }) => ({
    display: 'flex',
    gap: theme.spacing(1.5),
    width: '100%',
    minHeight: 60,
    padding: theme.spacing(1.25, 1.75),
    textAlign: 'left',
    '&:hover': { backgroundColor: theme.palette.background.raised },
    // The card would cut off an outline around it
    '&.Mui-focusVisible': { outlineOffset: -3 },
}))

export const Subject = styled('span')<{ unread: boolean }>(({ theme, unread }) => ({
    ...theme.typography.body1,
    flexGrow: 1,
    minWidth: 0,
    fontWeight: unread ? 700 : 600,
    overflowWrap: 'anywhere',
}))

export const AnnouncementDate = styled('span')(({ theme }) => ({
    ...theme.typography.body2,
    flexShrink: 0,
    color: theme.palette.text.secondary,
}))

export const AnnouncementBody = styled('div')(({ theme }) => ({
    maxWidth: '65ch',
    padding: theme.spacing(0, 1.75, 1.75),
    lineHeight: 1.5,
    overflowWrap: 'anywhere',
    '& > :first-of-type': { marginTop: 0 },
    '& > :last-child': { marginBottom: 0 },
    '& a': { color: 'inherit' },
}))
