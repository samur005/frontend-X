import {
    Alert,
    Badge,
    Button,
    Card,
    Group,
    Select,
    SimpleGrid,
    Stack,
    Switch,
    Text,
    TextInput,
    Title
} from '@mantine/core'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TbRefresh } from 'react-icons/tb'

import {
    useGetNodes,
    olcrtcQueryKeys,
    useGetOlcrtc,
    useSyncOlcrtc,
    useUpdateOlcrtc
} from '@shared/api/hooks'
import {
    OLCRTC_PROVIDER_TRANSPORTS,
    TOlcrtcProvider,
    TOlcrtcTransport,
    TOlcrtcView
} from '@shared/api/olcrtc-contract'
import { useIsMobile } from '@shared/hooks'
import { LoadingScreen, Page, PageHeaderShared } from '@shared/ui'
import { OlcrtcIcon } from '@shared/ui/logos'

import { OlcrtcServersCard } from './olcrtc-servers.card'
import { OlcrtcUsersCard } from './olcrtc-users.card'
import { isTransportValid, providerOptions } from './olcrtc-utils'

export const OlcrtcPageComponent = () => {
    const { t } = useTranslation()
    const queryClient = useQueryClient()
    const { data: view, isLoading, refetch } = useGetOlcrtc()
    const { data: nodes } = useGetNodes()

    const invalidate = async () => {
        await queryClient.invalidateQueries({ queryKey: olcrtcQueryKeys._def })
        await refetch()
    }

    if (isLoading || !view) {
        return <LoadingScreen />
    }

    return (
        <Page title={t('constants.olcrtc')}>
            <PageHeaderShared icon={<OlcrtcIcon size={24} />} title={t('constants.olcrtc')} />
            <Stack gap="md">
                <Alert color="blue" title={t('olcrtc.page.about-title')}>
                    <Text size="sm">{t('olcrtc.page.about-body')}</Text>
                </Alert>
                <OlcrtcSettingsCard
                    key={JSON.stringify(view.settings)}
                    onInvalidate={invalidate}
                    view={view}
                />
                <OlcrtcServersCard nodes={nodes ?? []} onInvalidate={invalidate} view={view} />
                <OlcrtcUsersCard enabled={view.settings.enabled} onInvalidate={invalidate} />
            </Stack>
        </Page>
    )
}

interface ISettingsProps {
    onInvalidate: () => Promise<void>
    view: TOlcrtcView
}

function OlcrtcSettingsCard(props: ISettingsProps) {
    const { onInvalidate, view } = props
    const { t } = useTranslation()
    const isMobile = useIsMobile()
    const { mutateAsync: updateOlcrtc, isPending: isSaving } = useUpdateOlcrtc()
    const { mutateAsync: syncOlcrtc, isPending: isSyncing } = useSyncOlcrtc()

    const [enabled, setEnabled] = useState(view.settings.enabled)
    const [remark, setRemark] = useState(view.settings.remark)
    const [defaultProvider, setDefaultProvider] = useState<TOlcrtcProvider>(
        view.settings.defaultProvider
    )
    const [defaultTransport, setDefaultTransport] = useState(view.settings.defaultTransport)
    const [autoGenerateRooms, setAutoGenerateRooms] = useState(view.settings.autoGenerateRooms)
    const [jitsiInstance, setJitsiInstance] = useState(view.settings.defaultJitsiInstance)
    const [dns, setDns] = useState(view.settings.dns)
    const [maxSession, setMaxSession] = useState(view.settings.maxSessionDuration)

    const handleSave = async () => {
        await updateOlcrtc({
            variables: {
                enabled,
                remark,
                defaultProvider,
                defaultTransport: defaultTransport as '' | TOlcrtcTransport,
                autoGenerateRooms,
                defaultJitsiInstance: jitsiInstance,
                dns,
                maxSessionDuration: maxSession.trim()
            }
        })
        await onInvalidate()
    }

    const allTransports = [
        ...new Set(Object.values(OLCRTC_PROVIDER_TRANSPORTS).flat())
    ] as TOlcrtcTransport[]

    return (
        <Card padding={isMobile ? 'md' : 'lg'} radius="md" withBorder>
            <Stack gap="sm">
                <Group justify="space-between">
                    <Group gap="xs">
                        <OlcrtcIcon size={20} />
                        <Title order={4}>{t('olcrtc.page.settings')}</Title>
                    </Group>
                    <Switch
                        checked={enabled}
                        label={t('olcrtc.page.enabled')}
                        onChange={(event) => setEnabled(event.currentTarget.checked)}
                    />
                </Group>
                <Text c="dimmed" size="sm">
                    {t('olcrtc.page.settings-description')}
                </Text>
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                    <TextInput
                        description={t('olcrtc.page.remark-description')}
                        label={t('olcrtc.page.remark')}
                        onChange={(event) => setRemark(event.currentTarget.value)}
                        value={remark}
                    />
                    <TextInput
                        description={t('olcrtc.page.jitsi-instance-description')}
                        label={t('olcrtc.page.default-jitsi-instance')}
                        onChange={(event) => setJitsiInstance(event.currentTarget.value)}
                        placeholder="meet.example.org"
                        value={jitsiInstance}
                    />
                </SimpleGrid>
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                    <Select
                        allowDeselect={false}
                        data={providerOptions()}
                        label={t('olcrtc.page.default-provider')}
                        onChange={(value) => {
                            if (!value) return
                            const next = value as TOlcrtcProvider
                            setDefaultProvider(next)
                            if (!isTransportValid(next, defaultTransport)) {
                                setDefaultTransport('')
                            }
                        }}
                        value={defaultProvider}
                    />
                    <Select
                        allowDeselect={false}
                        data={[
                            { value: '', label: t('olcrtc.page.transport-provider-default') },
                            ...allTransports.map((value) => ({ value, label: value }))
                        ]}
                        description={t('olcrtc.page.default-transport-description')}
                        label={t('olcrtc.page.default-transport')}
                        onChange={(value) => setDefaultTransport(value ?? '')}
                        value={defaultTransport}
                    />
                </SimpleGrid>
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                    <TextInput
                        label={t('olcrtc.page.dns')}
                        onChange={(event) => setDns(event.currentTarget.value)}
                        placeholder="8.8.8.8:53"
                        value={dns}
                    />
                    <TextInput
                        description={t('olcrtc.page.max-session-description')}
                        label={t('olcrtc.page.max-session')}
                        onChange={(event) => setMaxSession(event.currentTarget.value)}
                        placeholder="6h"
                        value={maxSession}
                    />
                </SimpleGrid>
                <Switch
                    checked={autoGenerateRooms}
                    description={t('olcrtc.page.auto-generate-rooms-description')}
                    label={t('olcrtc.page.auto-generate-rooms')}
                    onChange={(event) => setAutoGenerateRooms(event.currentTarget.checked)}
                />
                <Group>
                    <Button loading={isSaving} onClick={() => void handleSave()}>
                        {t('olcrtc.page.save-and-sync')}
                    </Button>
                    <Button
                        leftSection={<TbRefresh size={16} />}
                        loading={isSyncing}
                        onClick={() => void syncOlcrtc({}).then(() => onInvalidate())}
                        variant="light"
                    >
                        {t('olcrtc.page.sync-now')}
                    </Button>
                </Group>
                <Group gap="xs">
                    <Badge color={view.settings.enabled ? 'teal' : 'gray'} variant="light">
                        {view.settings.enabled
                            ? t('olcrtc.page.state-enabled')
                            : t('olcrtc.page.state-disabled')}
                    </Badge>
                    <Text c="dimmed" size="sm">
                        {t('olcrtc.page.status-line', {
                            servers: view.stats.servers,
                            keys: view.stats.keys,
                            active: view.stats.activeKeys
                        })}
                    </Text>
                </Group>
            </Stack>
        </Card>
    )
}
