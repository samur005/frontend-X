import {
    Alert,
    Button,
    Group,
    JsonInput,
    Modal,
    NumberInput,
    PasswordInput,
    Select,
    SimpleGrid,
    Stack,
    Switch,
    Text,
    TextInput
} from '@mantine/core'
import { GetNodesCommand } from '@remnawave/backend-contract'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TbWand } from 'react-icons/tb'

import {
    useCreateOlcrtcServer,
    useGenerateOlcrtcRoom,
    useUpdateOlcrtcServer
} from '@shared/api/hooks'
import {
    OLCRTC_DEFAULT_STATS_PORT,
    OLCRTC_GENERATABLE_PROVIDERS,
    OLCRTC_ROOM_PLACEHOLDERS,
    OlcrtcTransportOptionsSchema,
    TOlcrtcProvider,
    TOlcrtcServer,
    TOlcrtcSettings,
    TOlcrtcTransport,
    TOlcrtcTransportOptions
} from '@shared/api/olcrtc-contract'
import { useIsMobile } from '@shared/hooks'

import { isTransportValid, providerOptions, transportOptions } from './olcrtc-utils'

interface IProps {
    node: GetNodesCommand.Response['response'][number]
    onClose: () => void
    onSaved: () => Promise<void>
    server: null | TOlcrtcServer
    settings: TOlcrtcSettings
}

export function OlcrtcServerModal(props: IProps) {
    const { node, onClose, onSaved, server, settings } = props
    const { t } = useTranslation()
    const isMobile = useIsMobile()

    const { mutateAsync: createServer, isPending: isCreating } = useCreateOlcrtcServer()
    const { mutateAsync: updateServer, isPending: isUpdating } = useUpdateOlcrtcServer()
    const { mutateAsync: generateRoom, isPending: isGenerating } = useGenerateOlcrtcRoom()

    const [savedUuid, setSavedUuid] = useState<null | string>(server?.uuid ?? null)
    const [persisted, setPersisted] = useState(false)
    const [enabled, setEnabled] = useState(server?.enabled ?? true)
    const [provider, setProvider] = useState<TOlcrtcProvider>(
        server?.provider ?? settings.defaultProvider
    )
    const [transport, setTransport] = useState(() => {
        const initial = server?.transport ?? ''
        return isTransportValid(server?.provider ?? settings.defaultProvider, initial)
            ? initial
            : ''
    })
    const [autoGenerateRoom, setAutoGenerateRoom] = useState(
        server?.autoGenerateRoom ?? settings.autoGenerateRooms
    )
    const [roomId, setRoomId] = useState(server?.roomId ?? '')
    const [organizerToken, setOrganizerToken] = useState('')
    const [jitsiInstance, setJitsiInstance] = useState(server?.jitsiInstance ?? '')
    const [authToken, setAuthToken] = useState('')
    const [clearAuthToken, setClearAuthToken] = useState(false)
    const [dns, setDns] = useState(server?.dns ?? '')
    const [maxSession, setMaxSession] = useState(server?.maxSessionDuration ?? '')
    const [dtlsProfile, setDtlsProfile] = useState(server?.dtlsProfile ?? '')
    const [statsPort, setStatsPort] = useState<number | string>(
        server?.statsPort ?? OLCRTC_DEFAULT_STATS_PORT
    )
    const [debug, setDebug] = useState(server?.debug ?? false)
    const [tuning, setTuning] = useState(() =>
        server && Object.keys(server.transportOptions).length > 0
            ? JSON.stringify(server.transportOptions, null, 2)
            : ''
    )
    const [tuningError, setTuningError] = useState<null | string>(null)
    const [roomMessage, setRoomMessage] = useState<null | { color: string; text: string }>(null)

    const canGenerate = OLCRTC_GENERATABLE_PROVIDERS.includes(provider)
    const needsOrganizerToken = provider === 'vkcalls'
    const showJitsi = provider === 'jitsi'
    const showAuthToken = provider === 'max' || provider === 'wbstream' || provider === 'jitsi'
    const effectiveTransport =
        transport === '' ? transportOptions(provider, '')[1]?.value : transport

    const parseTuning = (): null | TOlcrtcTransportOptions | undefined => {
        if (!tuning.trim()) return {}
        try {
            const parsed = OlcrtcTransportOptionsSchema.safeParse(JSON.parse(tuning))
            if (!parsed.success) {
                setTuningError(t('olcrtc.page.tuning-invalid'))
                return null
            }
            setTuningError(null)
            return parsed.data
        } catch {
            setTuningError(t('olcrtc.page.tuning-invalid'))
            return null
        }
    }

    const buildBody = () => {
        const transportOptionsValue = parseTuning()
        if (transportOptionsValue === null) return null
        const statsPortValue = typeof statsPort === 'number' ? statsPort : Number(statsPort)
        return {
            enabled,
            provider,
            transport: transport as '' | TOlcrtcTransport,
            roomId: roomId.trim(),
            autoGenerateRoom,
            jitsiInstance: jitsiInstance.trim(),
            ...(authToken ? { authToken } : clearAuthToken ? { authToken: '' } : {}),
            dns: dns.trim(),
            maxSessionDuration: maxSession.trim(),
            dtlsProfile: dtlsProfile.trim(),
            statsPort:
                Number.isInteger(statsPortValue) && statsPortValue > 0
                    ? statsPortValue
                    : OLCRTC_DEFAULT_STATS_PORT,
            transportOptions: transportOptionsValue,
            debug,
            ...(needsOrganizerToken && organizerToken ? { organizerToken } : {})
        }
    }

    /** Persist the form; returns the server uuid or null when the form is invalid. */
    const persist = async (): Promise<null | string> => {
        const body = buildBody()
        if (!body) return null
        if (savedUuid) {
            await updateServer({ route: { uuid: savedUuid }, variables: body })
            setPersisted(true)
            return savedUuid
        }
        const created = await createServer({ variables: { ...body, nodeUuid: node.uuid } })
        setSavedUuid(created.uuid)
        setPersisted(true)
        return created.uuid
    }

    const handleSave = async () => {
        const uuid = await persist()
        if (uuid) await onSaved()
    }

    const handleGenerate = async () => {
        setRoomMessage(null)
        const uuid = await persist()
        if (!uuid) return
        try {
            const result = await generateRoom({
                route: { uuid },
                variables: {
                    syncNode: true,
                    ...(needsOrganizerToken && organizerToken ? { organizerToken } : {})
                }
            })
            setRoomId(result.roomId)
            setRoomMessage(
                result.synced
                    ? { color: 'teal', text: t('olcrtc.page.room-generated-synced') }
                    : {
                          color: 'yellow',
                          text: t('olcrtc.page.room-generated-not-synced', {
                              error: result.syncError ?? ''
                          })
                      }
            )
        } catch {
            // toast is shown by the mutation hook
        }
    }

    return (
        <Modal
            centered
            fullScreen={isMobile}
            onClose={() => (persisted ? void onSaved() : onClose())}
            opened
            size="lg"
            title={
                <Text fw={600} style={{ overflowWrap: 'anywhere' }}>
                    {server ? t('olcrtc.page.edit-server') : t('olcrtc.page.add-server')} —{' '}
                    {node.name}
                </Text>
            }
        >
            <Stack gap="sm">
                <Switch
                    checked={enabled}
                    label={t('olcrtc.page.server-enabled')}
                    onChange={(event) => setEnabled(event.currentTarget.checked)}
                />
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                    <Select
                        allowDeselect={false}
                        data={providerOptions()}
                        label={t('olcrtc.page.provider')}
                        onChange={(value) => {
                            if (!value) return
                            const next = value as TOlcrtcProvider
                            setProvider(next)
                            if (!isTransportValid(next, transport)) setTransport('')
                            if (!OLCRTC_GENERATABLE_PROVIDERS.includes(next)) {
                                setAutoGenerateRoom(false)
                            }
                            setRoomMessage(null)
                        }}
                        value={provider}
                    />
                    <Select
                        allowDeselect={false}
                        data={transportOptions(provider, t('olcrtc.page.transport-default'))}
                        description={t('olcrtc.page.transport-description')}
                        label={t('olcrtc.page.transport')}
                        onChange={(value) => setTransport(value ?? '')}
                        value={transport}
                    />
                </SimpleGrid>

                <Switch
                    checked={autoGenerateRoom}
                    description={
                        canGenerate
                            ? t('olcrtc.page.auto-generate-room-description')
                            : t('olcrtc.page.provider-manual-room')
                    }
                    disabled={!canGenerate}
                    label={t('olcrtc.page.auto-generate-room')}
                    onChange={(event) => setAutoGenerateRoom(event.currentTarget.checked)}
                />

                {needsOrganizerToken && (
                    <PasswordInput
                        description={t('olcrtc.page.organizer-token-description')}
                        label={t('olcrtc.page.organizer-token')}
                        onChange={(event) => setOrganizerToken(event.currentTarget.value)}
                        value={organizerToken}
                    />
                )}

                <Group align="flex-end" gap="xs" wrap={isMobile ? 'wrap' : 'nowrap'}>
                    <TextInput
                        description={t('olcrtc.page.room-id-description')}
                        label={t('olcrtc.page.room-id')}
                        onChange={(event) => setRoomId(event.currentTarget.value)}
                        placeholder={OLCRTC_ROOM_PLACEHOLDERS[provider]}
                        style={{ flex: 1, minWidth: 0 }}
                        styles={{ input: { fontFamily: 'monospace' } }}
                        value={roomId}
                        w={isMobile ? '100%' : undefined}
                    />
                    <Button
                        disabled={!canGenerate || (needsOrganizerToken && !organizerToken)}
                        fullWidth={isMobile}
                        leftSection={<TbWand size={16} />}
                        loading={isGenerating}
                        onClick={() => void handleGenerate()}
                        variant="light"
                    >
                        {t('olcrtc.page.generate-room')}
                    </Button>
                </Group>
                {needsOrganizerToken && !organizerToken && (
                    <Text c="dimmed" size="xs">
                        {t('olcrtc.page.vk-token-needed')}
                    </Text>
                )}
                {provider === 'salutejazz' && (
                    <Alert color="yellow" p="xs">
                        <Text size="xs">{t('olcrtc.page.salutejazz-warning')}</Text>
                    </Alert>
                )}
                {!canGenerate && (
                    <Text c="dimmed" size="xs">
                        {t('olcrtc.page.manual-room-hint')}
                    </Text>
                )}
                {roomMessage && (
                    <Alert color={roomMessage.color} p="xs">
                        <Text size="xs" style={{ overflowWrap: 'anywhere' }}>
                            {roomMessage.text}
                        </Text>
                    </Alert>
                )}

                {showJitsi && (
                    <TextInput
                        description={t('olcrtc.page.jitsi-instance-server-description', {
                            fallback: settings.defaultJitsiInstance || 'meet.jit.si'
                        })}
                        label={t('olcrtc.page.jitsi-instance')}
                        onChange={(event) => setJitsiInstance(event.currentTarget.value)}
                        placeholder={settings.defaultJitsiInstance || 'meet.jit.si'}
                        value={jitsiInstance}
                    />
                )}
                {showAuthToken && (
                    <Stack gap={4}>
                        <PasswordInput
                            description={
                                server?.hasAuthToken
                                    ? t('olcrtc.page.auth-token-stored')
                                    : t('olcrtc.page.auth-token-description')
                            }
                            label={t('olcrtc.page.auth-token')}
                            onChange={(event) => setAuthToken(event.currentTarget.value)}
                            value={authToken}
                        />
                        {server?.hasAuthToken && !authToken && (
                            <Switch
                                checked={clearAuthToken}
                                label={t('olcrtc.page.auth-token-clear')}
                                onChange={(event) => setClearAuthToken(event.currentTarget.checked)}
                                size="xs"
                            />
                        )}
                    </Stack>
                )}

                <SimpleGrid cols={{ base: 1, sm: 3 }}>
                    <TextInput
                        label={t('olcrtc.page.dns')}
                        onChange={(event) => setDns(event.currentTarget.value)}
                        placeholder={settings.dns || '8.8.8.8:53'}
                        value={dns}
                    />
                    <TextInput
                        label={t('olcrtc.page.max-session')}
                        onChange={(event) => setMaxSession(event.currentTarget.value)}
                        placeholder={settings.maxSessionDuration || '—'}
                        value={maxSession}
                    />
                    <NumberInput
                        label={t('olcrtc.page.stats-port')}
                        max={65535}
                        min={1}
                        onChange={setStatsPort}
                        value={statsPort}
                    />
                </SimpleGrid>
                <TextInput
                    description={t('olcrtc.page.dtls-profile-description')}
                    label={t('olcrtc.page.dtls-profile')}
                    onChange={(event) => setDtlsProfile(event.currentTarget.value)}
                    value={dtlsProfile}
                />
                <JsonInput
                    autosize
                    description={t('olcrtc.page.tuning-description', {
                        transport: effectiveTransport ?? ''
                    })}
                    error={tuningError}
                    label={t('olcrtc.page.tuning')}
                    maxRows={10}
                    minRows={3}
                    onChange={setTuning}
                    placeholder='{"vp8": {"fps": 25, "batchSize": 8}}'
                    validationError={t('olcrtc.page.tuning-invalid')}
                    value={tuning}
                />
                <Switch
                    checked={debug}
                    label={t('olcrtc.page.debug')}
                    onChange={(event) => setDebug(event.currentTarget.checked)}
                />

                <Group justify="flex-end" mt="sm">
                    <Button
                        onClick={() => (persisted ? void onSaved() : onClose())}
                        variant="default"
                    >
                        {t('common.action.cancel')}
                    </Button>
                    <Button loading={isCreating || isUpdating} onClick={() => void handleSave()}>
                        {t('olcrtc.page.save')}
                    </Button>
                </Group>
            </Stack>
        </Modal>
    )
}
