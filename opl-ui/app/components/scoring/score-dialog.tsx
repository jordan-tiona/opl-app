import { keyframes } from '@mui/material'

import { SheetDialog } from '~/components/common'

// Another tap on the ball button can land on what opened over it, so nothing in it reacts at first
const ignoreTaps = keyframes({ 'from, to': { pointerEvents: 'none' } })

/** What comes up over the scoreboard. */
export const ScoreDialog: React.FC<
    Pick<React.ComponentProps<typeof SheetDialog>, 'title' | 'subtitle' | 'onClose' | 'children'>
> = (props) => <SheetDialog {...props} sx={{ animation: `${ignoreTaps} 0.4s` }} />
