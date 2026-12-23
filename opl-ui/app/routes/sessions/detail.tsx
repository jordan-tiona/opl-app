import {
    ArrowBack as ArrowBackIcon,
    Delete as DeleteIcon,
    Edit as EditIcon,
    Save as SaveIcon,
    Schedule as ScheduleIcon,
} from '@mui/icons-material'
import {
    Alert,
    Box,
    Button,
    Card,
    CardContent,
    Checkbox,
    Chip,
    CircularProgress,
    FormControlLabel,
    FormHelperText,
    IconButton,
    Paper,
    Stack,
    Switch,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TextField,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material'
import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'

import { DeleteConfirmDialog, PageTabs } from '~/components/common'
import { DivisionMatches, ScheduleRoundRobinDialog } from '~/components/divisions'
import { DivisionPicker } from '~/components/sessions'
import { PastStandings } from '~/components/standings'
import { backTo, isValidDues, type Session, useAuth, useBack, useSnackbar, useUrlTab } from '~/lib'
import {
    useDeleteSession,
    useDivisionPlayers,
    useDivisions,
    useScores,
    useSession,
    useSessionStandings,
    useUpdateSession,
} from '~/lib/react-query'

const TABS = ['details', 'matches'] as const

export const SessionDetailPage: React.FC = () => {
    const { id } = useParams()
    const navigate = useNavigate()
    const back = useBack('/sessions')
    const sessionId = Number(id)

    const { user } = useAuth()
    const [tab, setTab] = useUrlTab(TABS)
    const { data: session, isLoading, error } = useSession(sessionId)
    const { data: allDivisions } = useDivisions()
    const [selectedDivisionId, setSelectedDivisionId] = useState<number>(0)

    const divisions = allDivisions?.filter((d) => session?.division_ids.includes(d.division_id))
    // Once a session has ended, show who played in it, even in divisions deleted since
    const { data: finalStandings } = useSessionStandings(session?.active === false ? sessionId : 0)
    const hasEnded = session?.active === false && !!finalStandings?.length
    const shownDivisions = hasEnded
        ? finalStandings.map((d) => ({ division_id: d.division_id, name: d.division_name }))
        : divisions
    const activeDivision =
        shownDivisions?.find((d) => d.division_id === selectedDivisionId) ?? shownDivisions?.[0]
    const activeDivisionId = activeDivision?.division_id ?? 0
    // The final standings bring their own players, and their divisions may be gone
    const { data: divisionPlayersList } = useDivisionPlayers(hasEnded ? 0 : activeDivisionId)
    const { data: scores } = useScores(hasEnded ? 0 : sessionId, activeDivisionId)
    const updateSession = useUpdateSession()
    const deleteSession = useDeleteSession()
    const { showSnackbar } = useSnackbar()

    const [formData, setFormData] = useState<Partial<Session>>({})
    const [hasChanges, setHasChanges] = useState(false)
    const [matchTimeChanged, setMatchTimeChanged] = useState(false)
    const [updateExistingMatches, setUpdateExistingMatches] = useState(false)
    const [scheduleOpen, setScheduleOpen] = useState(false)
    const [deleteOpen, setDeleteOpen] = useState(false)
    const theme = useTheme()
    const isMobile = useMediaQuery(theme.breakpoints.down('md'))

    useEffect(() => {
        if (session) {
            setFormData(session)
            setMatchTimeChanged(false)
            setUpdateExistingMatches(false)
        }
    }, [session])

    // Scores come in standings order. Players who haven't played yet go last.
    const divisionPlayers = useMemo(() => {
        const standings = new Map(scores?.map((s, rank) => [s.player_id, { rank, score: s.score }]))
        const getRank = (p: { player_id: number }) =>
            standings.get(p.player_id)?.rank ?? standings.size

        return (divisionPlayersList ?? [])
            .map((p) => ({ ...p, score: standings.get(p.player_id)?.score ?? 0 }))
            .sort((a, b) => getRank(a) - getRank(b))
    }, [divisionPlayersList, scores])

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target

        setFormData((prev) => ({ ...prev, [name]: value }))
        setHasChanges(true)
    }

    const handleSave = async () => {
        try {
            await updateSession.mutateAsync({
                id: sessionId,
                data: {
                    name: formData.name ?? '',
                    match_time: formData.match_time ?? null,
                    dues: Number(formData.dues ?? 0),
                    active: formData.active ?? true,
                    division_ids: formData.division_ids ?? session?.division_ids ?? [],
                    update_existing_matches: updateExistingMatches,
                },
            })
            showSnackbar('Session updated', 'success')
            setHasChanges(false)
            setMatchTimeChanged(false)
            setUpdateExistingMatches(false)
        } catch (err) {
            showSnackbar(err instanceof Error ? err.message : 'Failed to update session', 'error')
        }
    }

    const handleDelete = async () => {
        await deleteSession.mutateAsync(sessionId)
        navigate('/sessions')
    }

    if (isLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                <CircularProgress />
            </Box>
        )
    }

    if (error) {
        return <Alert severity="error">Failed to load session: {error.message}</Alert>
    }

    if (!session) {
        return <Alert severity="warning">Session not found</Alert>
    }

    const divisionChips = shownDivisions && shownDivisions.length > 1 && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2 }}>
            {shownDivisions.map((d) => (
                <Chip
                    clickable
                    color={d.division_id === activeDivisionId ? 'primary' : 'default'}
                    key={d.division_id}
                    label={d.name}
                    variant={d.division_id === activeDivisionId ? 'filled' : 'outlined'}
                    onClick={() => setSelectedDivisionId(d.division_id)}
                />
            ))}
        </Box>
    )

    return (
        <Box>
            <Button startIcon={<ArrowBackIcon />} sx={{ mb: 2 }} onClick={back.go}>
                {back.label}
            </Button>

            <Typography sx={{ mb: 2 }} variant="h3">
                {session.name}
            </Typography>

            <PageTabs
                tabs={[
                    { value: 'details', label: 'Details' },
                    { value: 'matches', label: 'Matches' },
                ]}
                value={tab}
                onChange={setTab}
            />

            {tab === 'matches' ? (
                <>
                    {divisionChips}
                    {activeDivision ? (
                        <DivisionMatches
                            divisionId={activeDivision.division_id}
                            session={session}
                            subtitle={activeDivision.name}
                        />
                    ) : (
                        <Card>
                            <CardContent>
                                <Typography align="center" color="text.secondary">
                                    Choose the divisions for this session on the Details tab, then
                                    save.
                                </Typography>
                            </CardContent>
                        </Card>
                    )}
                </>
            ) : (
                <>
                    <Card sx={{ mb: 3 }}>
                        <CardContent>
                            <Box
                                sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                }}
                            >
                                <Typography variant="h6">Session Details</Typography>
                                {isMobile && (
                                    <Box sx={{ display: 'flex', gap: 0.5 }}>
                                        {user?.is_admin && (
                                            <IconButton
                                                aria-label="Delete session"
                                                color="error"
                                                onClick={() => setDeleteOpen(true)}
                                            >
                                                <DeleteIcon />
                                            </IconButton>
                                        )}
                                        <IconButton
                                            aria-label="Save changes"
                                            color="primary"
                                            disabled={
                                                !hasChanges ||
                                                updateSession.isPending ||
                                                !isValidDues(formData.dues ?? 0)
                                            }
                                            onClick={handleSave}
                                        >
                                            {updateSession.isPending ? (
                                                <CircularProgress size={24} />
                                            ) : (
                                                <SaveIcon />
                                            )}
                                        </IconButton>
                                    </Box>
                                )}
                            </Box>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 2 }}>
                                <TextField
                                    fullWidth
                                    label="Name"
                                    name="name"
                                    value={formData.name ?? ''}
                                    onChange={handleInputChange}
                                />
                                <TextField
                                    fullWidth
                                    error={!isValidDues(formData.dues ?? 0)}
                                    helperText="Whole dollars, per player for each match"
                                    label="Dues ($)"
                                    name="dues"
                                    slotProps={{ htmlInput: { min: 0, step: 1 } }}
                                    type="number"
                                    value={formData.dues ?? 0}
                                    onChange={handleInputChange}
                                />
                                <DivisionPicker
                                    helperText="Removing a division deletes its scheduled matches in this session."
                                    value={formData.division_ids ?? []}
                                    onChange={(division_ids) => {
                                        setFormData((prev) => ({ ...prev, division_ids }))
                                        setHasChanges(true)
                                    }}
                                />
                                <Box sx={{ display: 'flex', gap: 2 }}>
                                    <Box sx={{ flex: 1 }}>
                                        <Typography color="text.secondary" variant="caption">
                                            Start Date
                                        </Typography>
                                        <Typography variant="body1">
                                            {session.start_date ?? '—'}
                                        </Typography>
                                    </Box>
                                    <Box sx={{ flex: 1 }}>
                                        <Typography color="text.secondary" variant="caption">
                                            End Date
                                        </Typography>
                                        <Typography variant="body1">
                                            {session.end_date ?? '—'}
                                        </Typography>
                                    </Box>
                                </Box>
                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={
                                                formData.match_time !== null &&
                                                formData.match_time !== undefined
                                            }
                                            onChange={(e) => {
                                                const newTime = e.target.checked ? '19:00' : null

                                                setFormData((prev) => ({
                                                    ...prev,
                                                    match_time: newTime,
                                                }))
                                                setHasChanges(true)
                                                setMatchTimeChanged(newTime !== session?.match_time)

                                                if (newTime === session?.match_time) {
                                                    setUpdateExistingMatches(false)
                                                }
                                            }}
                                        />
                                    }
                                    label="Specific match time"
                                />
                                {formData.match_time !== null &&
                                    formData.match_time !== undefined && (
                                        <TextField
                                            fullWidth
                                            label="Match Time"
                                            name="match_time"
                                            slotProps={{ inputLabel: { shrink: true } }}
                                            type="time"
                                            value={formData.match_time}
                                            onChange={(e) => {
                                                const { value } = e.target

                                                setFormData((prev) => ({
                                                    ...prev,
                                                    match_time: value,
                                                }))
                                                setHasChanges(true)
                                                setMatchTimeChanged(value !== session?.match_time)

                                                if (value === session?.match_time) {
                                                    setUpdateExistingMatches(false)
                                                }
                                            }}
                                        />
                                    )}
                                {matchTimeChanged && (
                                    <FormControlLabel
                                        control={
                                            <Checkbox
                                                checked={updateExistingMatches}
                                                onChange={(e) =>
                                                    setUpdateExistingMatches(e.target.checked)
                                                }
                                            />
                                        }
                                        label="Update scheduled (uncompleted) matches to reflect new time"
                                    />
                                )}
                                <Box>
                                    <FormControlLabel
                                        control={
                                            <Switch
                                                checked={formData.active ?? true}
                                                onChange={(e) => {
                                                    const active = e.target.checked

                                                    setFormData((prev) => ({ ...prev, active }))
                                                    setHasChanges(true)
                                                }}
                                            />
                                        }
                                        label="Active"
                                    />
                                    <FormHelperText sx={{ mt: 0 }}>
                                        Turn this off when the session is over. It moves to Past
                                        Sessions, and its final standings are kept.
                                    </FormHelperText>
                                </Box>
                            </Box>
                        </CardContent>
                    </Card>

                    {!isMobile && (
                        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mb: 3 }}>
                            {user?.is_admin && (
                                <Button
                                    color="error"
                                    startIcon={<DeleteIcon />}
                                    variant="outlined"
                                    onClick={() => setDeleteOpen(true)}
                                >
                                    Delete
                                </Button>
                            )}
                            <Button
                                disabled={
                                    !hasChanges ||
                                    updateSession.isPending ||
                                    !isValidDues(formData.dues ?? 0)
                                }
                                startIcon={<SaveIcon />}
                                variant="contained"
                                onClick={handleSave}
                            >
                                {updateSession.isPending ? 'Saving...' : 'Save Changes'}
                            </Button>
                        </Box>
                    )}

                    {hasEnded ? (
                        <>
                            <Typography sx={{ mb: 2 }} variant="h5">
                                Final Standings
                            </Typography>
                            <PastStandings isMobile={isMobile} session={session} />
                        </>
                    ) : (
                        <>
                            {divisionChips}

                            <Card>
                                <CardContent>
                                    <Box
                                        sx={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            mb: 2,
                                        }}
                                    >
                                        <Typography variant="h6">
                                            Standings ({divisionPlayers.length} players)
                                        </Typography>
                                        <Button
                                            disabled={divisionPlayers.length === 0 || hasChanges}
                                            startIcon={<ScheduleIcon />}
                                            variant="outlined"
                                            onClick={() => setScheduleOpen(true)}
                                        >
                                            Schedule Round Robin
                                        </Button>
                                    </Box>

                                    {divisionPlayers.length > 0 ? (
                                        isMobile ? (
                                            <Stack spacing={1.5}>
                                                {divisionPlayers.map((player, index) => {
                                                    const rank = index + 1

                                                    return (
                                                        <Card
                                                            key={player.player_id}
                                                            sx={{
                                                                bgcolor:
                                                                    rank <= 3
                                                                        ? 'action.hover'
                                                                        : 'inherit',
                                                                cursor: 'pointer',
                                                            }}
                                                            variant="outlined"
                                                            onClick={() =>
                                                                navigate(
                                                                    `/players/${player.player_id}`,
                                                                    backTo(
                                                                        session?.name ?? 'Session',
                                                                    ),
                                                                )
                                                            }
                                                        >
                                                            <CardContent
                                                                sx={{
                                                                    py: 1.5,
                                                                    px: 2,
                                                                    '&:last-child': { pb: 1.5 },
                                                                }}
                                                            >
                                                                <Box
                                                                    sx={{
                                                                        display: 'flex',
                                                                        alignItems: 'center',
                                                                        gap: 1.5,
                                                                    }}
                                                                >
                                                                    <Typography color="text.secondary">
                                                                        #{rank}
                                                                    </Typography>
                                                                    <Box
                                                                        sx={{
                                                                            flex: 1,
                                                                            minWidth: 0,
                                                                        }}
                                                                    >
                                                                        <Typography
                                                                            noWrap
                                                                            fontWeight={
                                                                                rank <= 3
                                                                                    ? 600
                                                                                    : 400
                                                                            }
                                                                        >
                                                                            {player.first_name}{' '}
                                                                            {player.last_name}
                                                                        </Typography>
                                                                    </Box>
                                                                    <Typography
                                                                        color="secondary.main"
                                                                        fontWeight={600}
                                                                    >
                                                                        {player.score} pts
                                                                    </Typography>
                                                                </Box>
                                                                <Box
                                                                    sx={{
                                                                        display: 'flex',
                                                                        gap: 2,
                                                                        mt: 0.5,
                                                                        ml: 4,
                                                                    }}
                                                                >
                                                                    <Typography
                                                                        color="text.secondary"
                                                                        variant="body2"
                                                                    >
                                                                        Rating: {player.rating}
                                                                    </Typography>
                                                                    <Typography
                                                                        color="text.secondary"
                                                                        variant="body2"
                                                                    >
                                                                        Games: {player.games_played}
                                                                    </Typography>
                                                                </Box>
                                                            </CardContent>
                                                        </Card>
                                                    )
                                                })}
                                            </Stack>
                                        ) : (
                                            <TableContainer component={Paper} variant="outlined">
                                                <Table>
                                                    <TableHead>
                                                        <TableRow>
                                                            <TableCell align="center">#</TableCell>
                                                            <TableCell>Name</TableCell>
                                                            <TableCell align="right">
                                                                Score
                                                            </TableCell>
                                                            <TableCell align="right">
                                                                Rating
                                                            </TableCell>
                                                            <TableCell align="right">
                                                                Games Played
                                                            </TableCell>
                                                            <TableCell align="right">
                                                                Actions
                                                            </TableCell>
                                                        </TableRow>
                                                    </TableHead>
                                                    <TableBody>
                                                        {divisionPlayers.map((player, index) => (
                                                            <TableRow hover key={player.player_id}>
                                                                <TableCell align="center">
                                                                    {index + 1}
                                                                </TableCell>
                                                                <TableCell>
                                                                    {player.first_name}{' '}
                                                                    {player.last_name}
                                                                </TableCell>
                                                                <TableCell align="right">
                                                                    {player.score}
                                                                </TableCell>
                                                                <TableCell align="right">
                                                                    {player.rating}
                                                                </TableCell>
                                                                <TableCell align="right">
                                                                    {player.games_played}
                                                                </TableCell>
                                                                <TableCell align="right">
                                                                    <IconButton
                                                                        size="small"
                                                                        onClick={() =>
                                                                            navigate(
                                                                                `/players/${player.player_id}`,
                                                                                backTo(
                                                                                    session?.name ??
                                                                                        'Session',
                                                                                ),
                                                                            )
                                                                        }
                                                                    >
                                                                        <EditIcon />
                                                                    </IconButton>
                                                                </TableCell>
                                                            </TableRow>
                                                        ))}
                                                    </TableBody>
                                                </Table>
                                            </TableContainer>
                                        )
                                    ) : (
                                        <Typography
                                            align="center"
                                            color="text.secondary"
                                            sx={{ py: 3 }}
                                        >
                                            {activeDivisionId
                                                ? 'No players in this division yet.'
                                                : 'Choose the divisions for this session above, then save.'}
                                        </Typography>
                                    )}
                                </CardContent>
                            </Card>
                        </>
                    )}
                </>
            )}

            <ScheduleRoundRobinDialog
                divisions={divisions ?? []}
                open={scheduleOpen}
                sessionEnd={session.end_date}
                sessionId={sessionId}
                sessionStart={session.start_date}
                onClose={() => setScheduleOpen(false)}
            />

            <DeleteConfirmDialog
                description={`Are you sure you want to delete "${session.name}"? Its unplayed matches will be deleted too. Played ones stay in players' history, but its standings are no longer shown. To end a session and keep its standings, turn off Active instead.`}
                isPending={deleteSession.isPending}
                open={deleteOpen}
                title="Delete Session"
                onClose={() => setDeleteOpen(false)}
                onConfirm={handleDelete}
            />
        </Box>
    )
}

export default SessionDetailPage
