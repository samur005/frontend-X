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
    NAIVE_DEFAULT_PORT,
    NAIVE_NETWORK_VALUES,
    NAIVE_QUIC_CC_VALUES,
    naivePortError,
    TNaiveView
} from '@shared/api/naive-contract'
import {
    naiveQueryKeys,
    useGetNaive,
    useGetNaiveNodeStatus,
    useGetNaiveUsers,
    useGetNodes,
    useRestartNaive,
    useUpdateNaive
} from '@shared/api/hooks'
import { useIsMobile } from '@shared/hooks'
import { LoadingScreen, Page, PageHeaderShared } from '@shared/ui'
import { AnytlsIcon } from '@shared/ui/logos'

export const NaivePageComponent = () => {
    const { t } = useTranslation()
    const queryClient = useQueryClient()
    const { data: view, isLoading: isViewLoading, refetch: refetchView } = useGetNaive()
    const { data: users, refetch: refetchUsers } = useGetNaiveUsers()
    const { data: nodes } = useGetNodes()
    const { data: nodeStatus, refetch: refetchNodeStatus } = useGetNaiveNodeStatus()

    const invalidate = async () => {
        await queryClient.invalidateQueries({ queryKey: naiveQueryKeys._def })
        await refetchView()
        await refetchUsers()
        await refetchNodeStatus()
    }

    if (isViewLoading || !view) {
        return <LoadingScreen />
    }

    return (
        <Page title={t('constants.naive')}>
            <PageHeaderShared icon={<AnytlsIcon size={24} />} title={t('constants.naive')} />
            <Stack gap="md">
                <Alert color="blue" title={t('naive.page.component.sidecar-egress-title')}>
                    {t('naive.page.component.sidecar-egress-body')}
                </Alert>
                <NaiveSettingsCard
                    key={JSON.stringify(view.config)}
                    onInvalidate={invalidate}
                    view={view}
                />
                <Card padding="md" radius="md" withBorder>
                    <Stack gap="xs">
                        <Title order={5}>{t('naive.page.component.instances')}</Title>
                        <Text c="dimmed" size="sm">
                            {t('naive.page.component.instances-count', {
                                count: view.instances.length,
                                nodes: nodes?.length ?? 0
                            })}
                        </Text>
                        {view.instances.map((instance) => (
                            <Group key={instance.uuid} justify="space-between">
                                <Text size="sm">
                                    {instance.nodeName} — {instance.listen}:{instance.listenPort} (
                                    {instance.network || 'both'})
                                </Text>
                                <Badge variant="light">{instance.users} users</Badge>
                            </Group>
                        ))}
                        {view.instances.length === 0 && (
                            <Text c="dimmed" size="sm">
                                {t('naive.page.component.no-instances')}
                            </Text>
                        )}
                    </Stack>
                </Card>
                <Card padding="md" radius="md" withBorder>
                    <Stack gap="xs">
                        <Title order={5}>{t('naive.page.component.users')}</Title>
                        <Text c="dimmed" size="sm">
                            {t('naive.page.component.users-count', { count: users?.length ?? 0 })}
                        </Text>
                    </Stack>
                </Card>
            </Stack>
        </Page>
    )
}

interface ISettingsProps {
    onInvalidate: () => Promise<void>
    view: TNaiveView
}

function NaiveSettingsCard(props: ISettingsProps) {
    const { onInvalidate, view } = props
    const { t } = useTranslation()
    const isMobile = useIsMobile()
    const { mutateAsync: updateNaive, isPending: isSaving } = useUpdateNaive()
    const { mutateAsync: restartNaive, isPending: isRestarting } = useRestartNaive()

    const [enabled, setEnabled] = useState(view.config.enabled)
    const [remark, setRemark] = useState(view.config.remark)
    const [defaultListenPort, setDefaultListenPort] = useState(
        view.config.defaultListenPort || NAIVE_DEFAULT_PORT
    )
    const [defaultNetwork, setDefaultNetwork] = useState(view.config.defaultNetwork || 'both')
    const [defaultQuicCc, setDefaultQuicCc] = useState(
        view.config.defaultQuicCongestionControl || ''
    )
    const [defaultSni, setDefaultSni] = useState(view.config.defaultSni)
    const [defaultInsecure, setDefaultInsecure] = useState(view.config.defaultInsecure)

    const portError = naivePortError(defaultListenPort)

    const handleSave = async () => {
        await updateNaive({
            variables: {
                enabled,
                remark,
                defaultListenPort,
                defaultNetwork,
                defaultQuicCongestionControl: defaultQuicCc,
                defaultSni: defaultSni.trim(),
                defaultInsecure,
                syncNodes: true
            }
        })
        await onInvalidate()
    }

    return (
        <Card padding={isMobile ? 'md' : 'lg'} radius="md" withBorder>
            <Stack gap="sm">
                <Group justify="space-between">
                    <Title order={4}>{t('naive.page.component.settings')}</Title>
                    <Switch
                        checked={enabled}
                        label={t('naive.page.component.enabled')}
                        onChange={(event) => setEnabled(event.currentTarget.checked)}
                    />
                </Group>
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                    <TextInput
                        label={t('naive.page.component.remark')}
                        onChange={(event) => setRemark(event.currentTarget.value)}
                        value={remark}
                    />
                    <NumberInput
                        allowDecimal={false}
                        description={t('naive.page.component.default-port-description')}
                        error={
                            portError ? t(`naive.page.component.port-error-${portError}`) : null
                        }
                        label={t('naive.page.component.default-port')}
                        max={65535}
                        min={1}
                        onChange={(value) => setDefaultListenPort(Number(value) || 0)}
                        value={defaultListenPort}
                    />
                </SimpleGrid>
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                    <Select
                        data={NAIVE_NETWORK_VALUES.map((value) => ({
                            value,
                            label: value === 'both' ? 'TCP + UDP (HTTP/2 + QUIC)' : value.toUpperCase()
                        }))}
                        label={t('naive.page.component.default-network')}
                        onChange={(value) => setDefaultNetwork(value ?? 'both')}
                        value={defaultNetwork}
                    />
                    <Select
                        data={NAIVE_QUIC_CC_VALUES.map((value) => ({
                            value,
                            label: value || '(default)'
                        }))}
                        label={t('naive.page.component.quic-cc')}
                        onChange={(value) => setDefaultQuicCc(value ?? '')}
                        value={defaultQuicCc}
                    />
                </SimpleGrid>
                <TextInput
                    description={t('naive.page.component.sni-description')}
                    label={t('naive.page.component.default-sni')}
                    onChange={(event) => setDefaultSni(event.currentTarget.value)}
                    placeholder="example.com"
                    value={defaultSni}
                />
                <Switch
                    checked={defaultInsecure}
                    description={t('naive.page.component.insecure-description')}
                    label={t('naive.page.component.default-insecure')}
                    onChange={(event) => setDefaultInsecure(event.currentTarget.checked)}
                />
                <Group>
                    <Button disabled={!!portError} loading={isSaving} onClick={() => void handleSave()}>
                        {t('naive.page.component.save-and-sync')}
                    </Button>
                    <Button
                        leftSection={<TbRefresh size={16} />}
                        loading={isRestarting}
                        onClick={() => void restartNaive({}).then(() => onInvalidate())}
                        variant="light"
                    >
                        {t('naive.page.component.reconcile-sidecars')}
                    </Button>
                </Group>
                <Group gap="xs">
                    <Badge color={view.config.enabled ? 'teal' : 'gray'} variant="light">
                        {view.config.enabled
                            ? t('naive.page.component.state-enabled')
                            : t('naive.page.component.state-disabled')}
                    </Badge>
                    <Text c="dimmed" size="sm">
                        {t('naive.page.component.status-line', {
                            instances: view.status.instances,
                            users: view.status.users
                        })}
                    </Text>
                </Group>
            </Stack>
        </Card>
    )
}
