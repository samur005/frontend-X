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

import { AWG_VERSION_VALUES, TAwgVersion, TAwgView } from '@shared/api/awg-contract'
import {
    awgQueryKeys,
    useGetAwg,
    useGetAwgNodeStatus,
    useGetAwgUsers,
    useGetNodes,
    useRestartAwg,
    useUpdateAwg
} from '@shared/api/hooks'
import { useIsMobile } from '@shared/hooks'
import { LoadingScreen, Page, PageHeaderShared } from '@shared/ui'
import { AwgIcon } from '@shared/ui/logos'

import { AwgInstancesCard } from './awg-instances.card'
import { AwgPreviewCard } from './awg-preview.card'
import { AwgUsersCard } from './awg-users.card'

export const AwgPageComponent = () => {
    const { t } = useTranslation()
    const queryClient = useQueryClient()
    const { data: view, isLoading: isViewLoading, refetch: refetchView } = useGetAwg()
    const { data: users, isLoading: isUsersLoading, refetch: refetchUsers } = useGetAwgUsers()
    const { data: nodes } = useGetNodes()
    const { data: nodeStatus, refetch: refetchNodeStatus } = useGetAwgNodeStatus()

    const invalidate = async () => {
        await queryClient.invalidateQueries({ queryKey: awgQueryKeys._def })
        await refetchView()
        await refetchUsers()
        await refetchNodeStatus()
    }

    if (isViewLoading || !view) {
        return <LoadingScreen />
    }

    return (
        <Page title={t('constants.awg')}>
            <PageHeaderShared icon={<AwgIcon size={24} />} title={t('constants.awg')} />
            <Stack gap="md">
                <AwgEgressAlert />
                <AwgSettingsCard
                    key={JSON.stringify(view.config)}
                    onInvalidate={invalidate}
                    view={view}
                />
                <AwgInstancesCard
                    nodes={nodes ?? []}
                    nodeStatus={nodeStatus ?? []}
                    onInvalidate={invalidate}
                    view={view}
                />
                <AwgUsersCard
                    hasInstances={view.instances.length > 0}
                    loading={isUsersLoading}
                    onInvalidate={invalidate}
                    users={users ?? []}
                />
                <AwgPreviewCard />
            </Stack>
        </Page>
    )
}

function AwgEgressAlert() {
    const { t } = useTranslation()
    return (
        <Alert color="blue" title={t('awg.page.component.sidecar-egress-title')}>
            {t('awg.page.component.sidecar-egress-body')}
        </Alert>
    )
}

interface ISettingsProps {
    onInvalidate: () => Promise<void>
    view: TAwgView
}

function AwgSettingsCard(props: ISettingsProps) {
    const { onInvalidate, view } = props
    const { t } = useTranslation()
    const isMobile = useIsMobile()
    const { mutateAsync: updateAwg, isPending: isSaving } = useUpdateAwg()
    const { mutateAsync: restartAwg, isPending: isRestarting } = useRestartAwg()

    const [enabled, setEnabled] = useState(view.config.enabled)
    const [remark, setRemark] = useState(view.config.remark)
    const [defaultVersion, setDefaultVersion] = useState<TAwgVersion>(
        (AWG_VERSION_VALUES as readonly string[]).includes(view.config.defaultVersion)
            ? (view.config.defaultVersion as TAwgVersion)
            : '2.0'
    )
    const [dns, setDns] = useState(view.config.dns)
    const [keepalive, setKeepalive] = useState(view.config.keepalive)
    const [allowedIps, setAllowedIps] = useState(view.config.allowedIps)
    const [mtu, setMtu] = useState(view.config.mtu)

    const handleSave = async () => {
        await updateAwg({
            variables: {
                enabled,
                remark,
                defaultVersion,
                dns,
                keepalive,
                allowedIps,
                mtu,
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
                        <AwgIcon size={20} />
                        <Title order={4}>{t('awg.page.component.settings')}</Title>
                    </Group>
                    <Switch
                        checked={enabled}
                        label={t('awg.page.component.enabled')}
                        onChange={(event) => setEnabled(event.currentTarget.checked)}
                    />
                </Group>
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                    <TextInput
                        label={t('awg.page.component.remark')}
                        onChange={(event) => setRemark(event.currentTarget.value)}
                        value={remark}
                    />
                    <Select
                        allowDeselect={false}
                        data={AWG_VERSION_VALUES.map((value) => ({
                            value,
                            label: versionLabel(value, t('awg.page.component.version-needs-client'))
                        }))}
                        description={t('awg.page.component.default-version-description')}
                        label={t('awg.page.component.default-version')}
                        onChange={(value) => value && setDefaultVersion(value as TAwgVersion)}
                        value={defaultVersion}
                    />
                </SimpleGrid>
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                    <TextInput
                        label={t('awg.page.component.dns')}
                        onChange={(event) => setDns(event.currentTarget.value)}
                        placeholder="1.1.1.1, 8.8.8.8"
                        value={dns}
                    />
                    <TextInput
                        label={t('awg.page.component.allowed-ips')}
                        onChange={(event) => setAllowedIps(event.currentTarget.value)}
                        placeholder="0.0.0.0/0, ::/0"
                        value={allowedIps}
                    />
                </SimpleGrid>
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                    <NumberInput
                        allowDecimal={false}
                        label={t('awg.page.component.keepalive')}
                        max={3600}
                        min={0}
                        onChange={(value) => setKeepalive(Number(value) || 0)}
                        value={keepalive}
                    />
                    <NumberInput
                        allowDecimal={false}
                        description={t('awg.page.component.mtu-description')}
                        label={t('awg.page.component.mtu')}
                        max={1500}
                        min={0}
                        onChange={(value) => setMtu(Number(value) || 0)}
                        value={mtu}
                    />
                </SimpleGrid>
                <Group>
                    <Button loading={isSaving} onClick={() => void handleSave()}>
                        {t('awg.page.component.save-and-sync')}
                    </Button>
                    <Button
                        leftSection={<TbRefresh size={16} />}
                        loading={isRestarting}
                        onClick={() => void restartAwg({}).then(() => onInvalidate())}
                        variant="light"
                    >
                        {t('awg.page.component.reconcile-sidecars')}
                    </Button>
                </Group>
                <Group gap="xs">
                    <Badge color={view.config.enabled ? 'teal' : 'gray'} variant="light">
                        {view.config.enabled
                            ? t('awg.page.component.state-enabled')
                            : t('awg.page.component.state-disabled')}
                    </Badge>
                    <Text c="dimmed" size="sm">
                        {t('awg.page.component.status-line', {
                            instances: view.status.instances,
                            peers: view.status.peers,
                            egress: view.status.egress
                        })}
                    </Text>
                </Group>
            </Stack>
        </Card>
    )
}

/** 3.x needs a client that understands the new fields, so the picker says so. */
export function versionLabel(value: string, needsClientNote: string): string {
    return value.startsWith('3.') ? `${value} — ${needsClientNote}` : value
}
