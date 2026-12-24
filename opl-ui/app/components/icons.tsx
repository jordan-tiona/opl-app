import { SvgIcon, type SvgIconProps } from '@mui/material'
import {
    ArrowLeft,
    ArrowRight,
    ArrowUpDown,
    Ban,
    Calendar,
    ChartColumn,
    Check,
    ChevronDown,
    ChevronRight,
    CircleAlert,
    CircleCheck,
    CircleDollarSign,
    CircleDot,
    CircleQuestionMark,
    Clock,
    Ellipsis,
    ExternalLink,
    Eye,
    Flag,
    Globe,
    Hourglass,
    House,
    Info,
    LayoutDashboard,
    List,
    ListFilter,
    LogOut,
    MessageCircle,
    Minus,
    Pencil,
    Phone,
    Plus,
    Printer,
    Save,
    Search,
    Send,
    Star,
    Trash2,
    TrendingDown,
    TrendingUp,
    TriangleAlert,
    Trophy,
    Undo2,
    User,
    UserPlus,
    Users,
    Wallet,
    X,
    type LucideIcon,
} from 'lucide-react'

export type IconComponent = React.FC<SvgIconProps>

/** A Lucide icon that takes MUI's icon props, and gets its size and color from the button it's in. */
const icon = (lucideIcon: LucideIcon): IconComponent => {
    // MUI fills its icons in, and Lucide's are outlines
    const Icon: IconComponent = ({ sx, ...props }) => (
        <SvgIcon
            component={lucideIcon}
            {...props}
            sx={[{ fill: 'none' }, ...(Array.isArray(sx) ? sx : [sx])]}
        />
    )

    return Icon
}

export const AddIcon = icon(Plus)
export const ArrowBackIcon = icon(ArrowLeft)
export const ArrowForwardIcon = icon(ArrowRight)
export const BlockIcon = icon(Ban)
export const CalendarIcon = icon(Calendar)
export const ChatIcon = icon(MessageCircle)
export const CheckCircleIcon = icon(CircleCheck)
export const CheckIcon = icon(Check)
export const ChevronRightIcon = icon(ChevronRight)
export const ClockIcon = icon(Clock)
export const CloseIcon = icon(X)
export const DashboardIcon = icon(LayoutDashboard)
export const DeleteIcon = icon(Trash2)
export const DuesIcon = icon(Wallet)
export const EditIcon = icon(Pencil)
export const ErrorIcon = icon(CircleAlert)
export const ExpandMoreIcon = icon(ChevronDown)
export const FilterIcon = icon(ListFilter)
export const FinishIcon = icon(Flag)
export const FlipIcon = icon(ArrowUpDown)
export const GamesIcon = icon(CircleDot)
export const HelpIcon = icon(CircleQuestionMark)
export const HomeIcon = icon(House)
export const HourglassIcon = icon(Hourglass)
export const InfoIcon = icon(Info)
export const LaunchIcon = icon(ExternalLink)
export const LogoutIcon = icon(LogOut)
export const MatchesIcon = icon(List)
export const MoreIcon = icon(Ellipsis)
export const PaidIcon = icon(CircleDollarSign)
export const PeopleIcon = icon(Users)
export const PersonAddIcon = icon(UserPlus)
export const PersonIcon = icon(User)
export const PhoneIcon = icon(Phone)
export const PrintIcon = icon(Printer)
export const RemoveIcon = icon(Minus)
export const SaveIcon = icon(Save)
export const SearchIcon = icon(Search)
export const SendIcon = icon(Send)
export const StandingsIcon = icon(ChartColumn)
export const StarIcon = icon(Star)
export const TrendingDownIcon = icon(TrendingDown)
export const TrendingUpIcon = icon(TrendingUp)
export const TrophyIcon = icon(Trophy)
export const UndoIcon = icon(Undo2)
export const ViewIcon = icon(Eye)
export const WarningIcon = icon(TriangleAlert)
export const WebsiteIcon = icon(Globe)
