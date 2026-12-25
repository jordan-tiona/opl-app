import {
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogContentText,
    DialogTitle,
} from '@mui/material'

interface DeleteConfirmDialogProps {
    open: boolean
    title: string
    description: string
    /** Pressed to go ahead */
    confirmLabel?: string
    /** Red unless it's something other than deleting */
    confirmColor?: 'error' | 'primary'
    isPending: boolean
    onConfirm: () => void
    onClose: () => void
}

export const DeleteConfirmDialog: React.FC<DeleteConfirmDialogProps> = ({
    open,
    title,
    description,
    confirmLabel = 'Delete',
    confirmColor = 'error',
    isPending,
    onConfirm,
    onClose,
}) => (
    <Dialog open={open} onClose={onClose}>
        <DialogTitle>{title}</DialogTitle>
        <DialogContent>
            <DialogContentText>{description}</DialogContentText>
        </DialogContent>
        <DialogActions>
            <Button disabled={isPending} onClick={onClose}>
                Cancel
            </Button>
            <Button color={confirmColor} disabled={isPending} variant="contained" onClick={onConfirm}>
                {isPending ? 'One moment...' : confirmLabel}
            </Button>
        </DialogActions>
    </Dialog>
)
