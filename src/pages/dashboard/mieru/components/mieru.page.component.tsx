import {
    Alert,
    Badge,
    Button,
    Card,
    Group,
    NumberInput,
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
    mieruQueryKeys,
    useGetMieru,
    useGetMieruNodeStatus,
    useGetMieruUsers,
    useGetNodes,
    useRestartMieru,
    useUpdateMieru
} from '@shared/api/hooks'
import {
    MIERU_DEFAULT_PORT,
    MIERU_MULTIPLEXING_VALUES,
    MIERU_TRANSPORT_VALUES,
    mieruPortError,
    TMieruMultiplexing,
    TMieruTransport,
    TMieruView
} from '@shared/api/mieru-contract'
import { useIsMobile } from '@shared/hooks'
import { LoadingScreen, Page, PageHeaderShared } from '@shared/ui'
import { MieruIcon } from '@shared/ui/logos'

import { MieruInstancesCard } from './mieru-instances.card'
import { MieruPreviewCard } from './mieru-preview.card'
import { MieruUsersCard } from './mieru-users.card'

const MULTIPLEXING_LABEL_KEYS = {
    '': 'mieru.page.component.multiplexing-default',
    MULTIPLEXING_OFF: 'mieru.page.component.multiplexing-off',
    MULTIPLEXING_LOW: 'mieru.page.component.multiplexing-low',
    MULTIPLEXING_MIDDLE: 'mieru.page.component.multiplexing-middle',
    MULTIPLEXING_HIGH: 'mieru.page.component.multiplexing-high'
} as const satisfies Record<TMieruMultiplexing, string>

export const MieruPageComponent = () => {
    const { t } = useTranslation()
    const queryClient = useQueryClient()
    const { data: view, isLoading: isViewLoading, refetch: refetchView } = useGetMieru()
    const { data: users, isLoading: isUsersLoading, refetch: refetchUsers } = useGetMieruUsers()
    const { data: nodes } = useGetNodes()
    const { data: nodeStatus, refetch: refetchNodeStatus } = useGetMieruNodeStatus()

    const invalidate = async () => {
        await queryClient.invalidateQueries({ queryKey: mieruQueryKeys._def })
        await refetchView()
        await refetchUsers()
        await refetchNodeStatus()
    }

    if (isViewLoading || !view) {
        return <LoadingScreen />
    }

    return (
        <Page title={t('constants.mieru')}>
            <PageHeaderShared icon={<MieruIcon size={24} />} title={t('constants.mieru')} />
            <Stack gap="md">
                <Alert color="blue" title={t('mieru.page.component.sidecar-egress-title')}>
                    {t('mieru.page.component.sidecar-egress-body')}
                </Alert>
                <MieruSettingsCard
                    key={JSON.stringify(view.config)}
                    onInvalidate={invalidate}
                    view={view}
                />
                <MieruInstancesCard
                    nodes={nodes ?? []}
                    nodeStatus={nodeStatus ?? []}
                    onInvalidate={invalidate}
                    view={view}
                />
                <MieruUsersCard
                    hasInstances={view.instances.length > 0}
                    loading={isUsersLoading}
                    onInvalidate={invalidate}
                    users={users ?? []}
                />
                <MieruPreviewCard />
            </Stack>
        </Page>
    )
}

interface ISettingsProps {
    onInvalidate: () => Promise<void>
    view: TMieruView
}

function MieruSettingsCard(props: ISettingsProps) {
    const { onInvalidate, view } = props
    const { t } = useTranslation()
    const isMobile = useIsMobile()
    const { mutateAsync: updateMieru, isPending: isSaving } = useUpdateMieru()
    const { mutateAsync: restartMieru, isPending: isRestarting } = useRestartMieru()

    const [enabled, setEnabled] = useState(view.config.enabled)
    const [remark, setRemark] = useState(view.config.remark)
    const [defaultListenPort, setDefaultListenPort] = useState(
        view.config.defaultListenPort || MIERU_DEFAULT_PORT
    )
    const [defaultTransport, setDefaultTransport] = useState<TMieruTransport>(
        view.config.defaultTransport
    )
    const [multiplexing, setMultiplexing] = useState<TMieruMultiplexing>(view.config.multiplexing)
    const [mtu, setMtu] = useState<number | string>(view.config.mtu ?? '')
    const [userHintIsMandatory, setUserHintIsMandatory] = useState(view.config.userHintIsMandatory)

    const portError = mieruPortError(defaultListenPort)
    const mtuValue = mtu === '' ? null : Number(mtu)
    const mtuError =
        mtuValue !== null && (!Number.isInteger(mtuValue) || mtuValue < 1280 || mtuValue > 1500)

    const handleSave = async () => {
        await updateMieru({
            variables: {
                enabled,
                remark,
                defaultListenPort,
                defaultTransport,
                multiplexing,
                mtu: mtuValue,
                userHintIsMandatory,
                syncNodes: true
            }
        })
        await onInvalidate()
    }

    return (
        <Card padding={isMobile ? 'md' : 'lg'} radius="md" withBorder>
            <Stack gap="sm">
                <Group justify="space-between">
                    <Group gap="xs">
                        <MieruIcon size={20} />
                        <Title order={4}>{t('mieru.page.component.settings')}</Title>
                    </Group>
                    <Switch
                        checked={enabled}
                        label={t('mieru.page.component.enabled')}
                        onChange={(event) => setEnabled(event.currentTarget.checked)}
                    />
                </Group>
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                    <TextInput
                        label={t('mieru.page.component.remark')}
                        onChange={(event) => setRemark(event.currentTarget.value)}
                        value={remark}
                    />
                    <NumberInput
                        allowDecimal={false}
                        description={t('mieru.page.component.default-port-description')}
                        error={portError ? t(`mieru.page.component.port-error-${portError}`) : null}
                        label={t('mieru.page.component.default-port')}
                        max={65535}
                        min={1}
                        onChange={(value) => setDefaultListenPort(Number(value) || 0)}
                        value={defaultListenPort}
                    />
                </SimpleGrid>
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                    <Select
                        allowDeselect={false}
                        data={MIERU_TRANSPORT_VALUES.map((value) => ({ value, label: value }))}
                        description={t('mieru.page.component.transport-description')}
                        label={t('mieru.page.component.default-transport')}
                        onChange={(value) => value && setDefaultTransport(value as TMieruTransport)}
                        value={defaultTransport}
                    />
                    <Select
                        allowDeselect={false}
                        data={MIERU_MULTIPLEXING_VALUES.map((value) => ({
                            value,
                            label: t(MULTIPLEXING_LABEL_KEYS[value])
                        }))}
                        description={t('mieru.page.component.multiplexing-description')}
                        label={t('mieru.page.component.multiplexing')}
                        onChange={(value) =>
                            value !== null && setMultiplexing(value as TMieruMultiplexing)
                        }
                        value={multiplexing}
                    />
                </SimpleGrid>
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                    <NumberInput
                        allowDecimal={false}
                        description={t('mieru.page.component.mtu-description')}
                        error={mtuError ? t('mieru.page.component.mtu-error') : null}
                        label={t('mieru.page.component.mtu')}
                        max={1500}
                        min={1280}
                        onChange={setMtu}
                        placeholder="1400"
                        value={mtu}
                    />
                    <Switch
                        checked={userHintIsMandatory}
                        description={t('mieru.page.component.user-hint-description')}
                        label={t('mieru.page.component.user-hint')}
                        mt={{ base: 0, sm: 'lg' }}
                        onChange={(event) => setUserHintIsMandatory(event.currentTarget.checked)}
                    />
                </SimpleGrid>
                <Group>
                    <Button
                        disabled={!!portError || mtuError}
                        loading={isSaving}
                        onClick={() => void handleSave()}
                    >
                        {t('mieru.page.component.save-and-sync')}
                    </Button>
                    <Button
                        leftSection={<TbRefresh size={16} />}
                        loading={isRestarting}
                        onClick={() => void restartMieru({}).then(() => onInvalidate())}
                        variant="light"
                    >
                        {t('mieru.page.component.reconcile-sidecars')}
                    </Button>
                </Group>
                <Group gap="xs">
                    <Badge color={view.config.enabled ? 'teal' : 'gray'} variant="light">
                        {view.config.enabled
                            ? t('mieru.page.component.state-enabled')
                            : t('mieru.page.component.state-disabled')}
                    </Badge>
                    <Text c="dimmed" size="sm">
                        {t('mieru.page.component.status-line', {
                            instances: view.status.instances,
                            users: view.status.users,
                            egress: view.status.egress
                        })}
                    </Text>
                </Group>
            </Stack>
        </Card>
    )
}
