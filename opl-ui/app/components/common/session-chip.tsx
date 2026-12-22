import { Chip } from '@mui/material'

/** Names the session a match belongs to. Shows nothing for a match without one. */
export const SessionChip: React.FC<{ name?: string }> = ({ name }) =>
    name ? <Chip label={name} size="small" sx={{ maxWidth: '100%' }} variant="outlined" /> : null
