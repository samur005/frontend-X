import {
    Alert,
    Badge,
    Button,
    Group,
    NumberInput,
    Select,
    SimpleGrid,
    Stack,
    Switch,
    Text,
    TextInput,
    Title,
    Card
} from '@mantine/core'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TbRefresh } from 'react-icons/tb'

import {
    NAIVE_DEFAULT_PORT,
    NAIVE_LINK_SELECT_VALUES,
    NAIVE_NETWORK_VALUES,
    NAIVE_QUIC_CC_VALUES,
    isNaiveLinkSelect,
    naiveLinkSelectConflicts,
    naivePortError,
    TNaiveLinkSelect,
    TNaiveView
} from '@shared/api/naive-contract'
import {
    naiveQueryKeys,
    useGetNaive,
    useGetNaiveUsers,
    useGetNodes,
    useRestartNaive,
    useUpdateNaive
} from '@shared/api/hooks'
import { useIsMobile } from '@shared/hooks'
import { LoadingScreen, Page, PageHeaderShared } from '@shared/ui'
import { NaiveIcon } from '@shared/ui/logos'

import { NaiveInstancesCard } from './naive-instances.card'
import { NaiveUsersCard } from './naive-users.card'

export const NaivePageComponent = () => {
    const { t } = useTranslation()
    const queryClient = useQueryClient()
    const { data: view, isLoading: isViewLoading, refetch: refetchView } = useGetNaive()
    const { data: users, isLoading: isUsersLoading, refetch: refetchUsers } = useGetNaiveUsers()
    const { data: nodes } = useGetNodes()

    const invalidate = async () => {
        await queryClient.invalidateQueries({ queryKey: naiveQueryKeys._def })
        await refetchView()
        await refetchUsers()
    }

    if (isViewLoading || !view) {
        return <LoadingScreen />
    }

    return (
        <Page title={t('constants.naive')}>
            <PageHeaderShared icon={<NaiveIcon size={24} />} title={t('constants.naive')} />
            <Stack gap="md">
                <Alert color="blue" title={t('naive.page.component.sidecar-egress-title')}>
                    {t('naive.page.component.sidecar-egress-body')}
                </Alert>
                <NaiveSettingsCard
                    key={JSON.stringify(view.config)}
                    onInvalidate={invalidate}
                    view={view}
                />
                <NaiveInstancesCard
                    nodes={nodes ?? []}
                    onInvalidate={invalidate}
                    view={view}
                />
                <NaiveUsersCard
                    hasInstances={view.instances.length > 0}
                    loading={isUsersLoading}
                    onInvalidate={invalidate}
                    users={users ?? []}
                />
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
    const [defaultLinkSelect, setDefaultLinkSelect] = useState<TNaiveLinkSelect>(
        isNaiveLinkSelect(view.config.defaultLinkSelect)
            ? view.config.defaultLinkSelect
            : 'all'
    )
    const [defaultIncludeLegacyLink, setDefaultIncludeLegacyLink] = useState(
        view.config.defaultIncludeLegacyLink ?? true
    )
    const linkConflict = naiveLinkSelectConflicts(defaultLinkSelect, defaultNetwork)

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
                defaultLinkSelect,
                defaultIncludeLegacyLink,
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
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                    <Select
                        allowDeselect={false}
                        data={NAIVE_LINK_SELECT_VALUES.map((value) => ({
                            value,
                            label: t(LINK_SELECT_LABEL_KEYS[value])
                        }))}
                        description={t('naive.page.component.link-select-hint')}
                        label={t('naive.page.component.link-select')}
                        onChange={(value) =>
                            setDefaultLinkSelect(isNaiveLinkSelect(value) ? value : 'all')
                        }
                        value={defaultLinkSelect}
                    />
                    <Switch
                        checked={defaultIncludeLegacyLink}
                        description={t('naive.page.component.legacy-link-description')}
                        label={t('naive.page.component.legacy-link')}
                        mt="xl"
                        onChange={(event) =>
                            setDefaultIncludeLegacyLink(event.currentTarget.checked)
                        }
                    />
                </SimpleGrid>
                {linkConflict && (
                    <Alert color="yellow" variant="light">
                        <Text size="sm">
                            {t(
                                defaultLinkSelect === 'h3'
                                    ? 'naive.page.component.link-conflict-h3'
                                    : 'naive.page.component.link-conflict-h2',
                                {
                                    legacy: defaultIncludeLegacyLink
                                        ? t('naive.page.component.legacy-link-kept')
                                        : t('naive.page.component.legacy-link-off')
                                }
                            )}
                        </Text>
                    </Alert>
                )}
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

const LINK_SELECT_LABEL_KEYS = {
    all: 'naive.page.component.link-select-all',
    h2: 'naive.page.component.link-select-h2',
    h3: 'naive.page.component.link-select-h3'
} as const

