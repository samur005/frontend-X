import {
    Alert,
    Badge,
    Button,
    Card,
    Group,
    NumberInput,
    SimpleGrid,
    Stack,
    Switch,
    Text,
    Textarea,
    TextInput,
    Title
} from '@mantine/core'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TbRefresh } from 'react-icons/tb'

import {
    ANYTLS_DEFAULT_ALPN,
    ANYTLS_DEFAULT_PORT,
    anytlsPortError,
    TAnytlsView
} from '@shared/api/anytls-contract'
import {
    anytlsQueryKeys,
    useGetAnytls,
    useGetAnytlsNodeStatus,
    useGetAnytlsUsers,
    useGetNodes,
    useRestartAnytls,
    useUpdateAnytls
} from '@shared/api/hooks'
import { useIsMobile } from '@shared/hooks'
import { LoadingScreen, Page, PageHeaderShared } from '@shared/ui'
import { AnytlsIcon } from '@shared/ui/logos'

import { AnytlsInstancesCard } from './anytls-instances.card'
import { AnytlsPreviewCard } from './anytls-preview.card'
import { AnytlsUsersCard } from './anytls-users.card'

export const AnytlsPageComponent = () => {
    const { t } = useTranslation()
    const queryClient = useQueryClient()
    const { data: view, isLoading: isViewLoading, refetch: refetchView } = useGetAnytls()
    const { data: users, isLoading: isUsersLoading, refetch: refetchUsers } = useGetAnytlsUsers()
    const { data: nodes } = useGetNodes()
    const { data: nodeStatus, refetch: refetchNodeStatus } = useGetAnytlsNodeStatus()

    const invalidate = async () => {
        await queryClient.invalidateQueries({ queryKey: anytlsQueryKeys._def })
        await refetchView()
        await refetchUsers()
        await refetchNodeStatus()
    }

    if (isViewLoading || !view) {
        return <LoadingScreen />
    }

    return (
        <Page title={t('constants.anytls')}>
            <PageHeaderShared icon={<AnytlsIcon size={24} />} title={t('constants.anytls')} />
            <Stack gap="md">
                <Alert color="blue" title={t('anytls.page.component.sidecar-egress-title')}>
                    {t('anytls.page.component.sidecar-egress-body')}
                </Alert>
                <AnytlsSettingsCard
                    key={JSON.stringify(view.config)}
                    onInvalidate={invalidate}
                    view={view}
                />
                <AnytlsInstancesCard
                    nodes={nodes ?? []}
                    nodeStatus={nodeStatus ?? []}
                    onInvalidate={invalidate}
                    view={view}
                />
                <AnytlsUsersCard
                    hasInstances={view.instances.length > 0}
                    loading={isUsersLoading}
                    onInvalidate={invalidate}
                    users={users ?? []}
                />
                <AnytlsPreviewCard />
            </Stack>
        </Page>
    )
}

interface ISettingsProps {
    onInvalidate: () => Promise<void>
    view: TAnytlsView
}

function AnytlsSettingsCard(props: ISettingsProps) {
    const { onInvalidate, view } = props
    const { t } = useTranslation()
    const isMobile = useIsMobile()
    const { mutateAsync: updateAnytls, isPending: isSaving } = useUpdateAnytls()
    const { mutateAsync: restartAnytls, isPending: isRestarting } = useRestartAnytls()

    const [enabled, setEnabled] = useState(view.config.enabled)
    const [remark, setRemark] = useState(view.config.remark)
    const [defaultListenPort, setDefaultListenPort] = useState(
        view.config.defaultListenPort || ANYTLS_DEFAULT_PORT
    )
    const [defaultSni, setDefaultSni] = useState(view.config.defaultSni)
    const [defaultAlpn, setDefaultAlpn] = useState(view.config.defaultAlpn)
    const [defaultInsecure, setDefaultInsecure] = useState(view.config.defaultInsecure)
    const [paddingScheme, setPaddingScheme] = useState(view.config.paddingScheme)
    // PEMs are write-only: the API never returns them.
    const [certificatePem, setCertificatePem] = useState('')
    const [keyPem, setKeyPem] = useState('')

    const portError = anytlsPortError(defaultListenPort)
    const pemIncomplete = !!certificatePem.trim() !== !!keyPem.trim()

    const handleSave = async () => {
        const hasPem = !!certificatePem.trim() && !!keyPem.trim()
        await updateAnytls({
            variables: {
                enabled,
                remark,
                defaultListenPort,
                defaultSni: defaultSni.trim(),
                defaultAlpn: defaultAlpn.trim(),
                defaultInsecure,
                paddingScheme,
                ...(hasPem
                    ? {
                          certSource: 'pem' as const,
                          defaultCertificatePem: certificatePem,
                          defaultKeyPem: keyPem
                      }
                    : {}),
                syncNodes: true
            }
        })
        setCertificatePem('')
        setKeyPem('')
        await onInvalidate()
    }

    return (
        <Card padding={isMobile ? 'md' : 'lg'} radius="md" withBorder>
            <Stack gap="sm">
                <Group justify="space-between">
                    <Group gap="xs">
                        <AnytlsIcon size={20} />
                        <Title order={4}>{t('anytls.page.component.settings')}</Title>
                    </Group>
                    <Switch
                        checked={enabled}
                        label={t('anytls.page.component.enabled')}
                        onChange={(event) => setEnabled(event.currentTarget.checked)}
                    />
                </Group>
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                    <TextInput
                        label={t('anytls.page.component.remark')}
                        onChange={(event) => setRemark(event.currentTarget.value)}
                        value={remark}
                    />
                    <NumberInput
                        allowDecimal={false}
                        description={t('anytls.page.component.default-port-description')}
                        error={
                            portError ? t(`anytls.page.component.port-error-${portError}`) : null
                        }
                        label={t('anytls.page.component.default-port')}
                        max={65535}
                        min={1}
                        onChange={(value) => setDefaultListenPort(Number(value) || 0)}
                        value={defaultListenPort}
                    />
                </SimpleGrid>
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                    <TextInput
                        description={t('anytls.page.component.sni-description')}
                        label={t('anytls.page.component.default-sni')}
                        onChange={(event) => setDefaultSni(event.currentTarget.value)}
                        placeholder="example.com"
                        value={defaultSni}
                    />
                    <TextInput
                        label={t('anytls.page.component.default-alpn')}
                        onChange={(event) => setDefaultAlpn(event.currentTarget.value)}
                        placeholder={ANYTLS_DEFAULT_ALPN}
                        value={defaultAlpn}
                    />
                </SimpleGrid>
                <Switch
                    checked={defaultInsecure}
                    description={t('anytls.page.component.insecure-description')}
                    label={t('anytls.page.component.default-insecure')}
                    onChange={(event) => setDefaultInsecure(event.currentTarget.checked)}
                />
                <Textarea
                    autosize
                    description={t('anytls.page.component.padding-scheme-description')}
                    label={t('anytls.page.component.padding-scheme')}
                    maxRows={10}
                    minRows={3}
                    onChange={(event) => setPaddingScheme(event.currentTarget.value)}
                    styles={{ input: { fontFamily: 'monospace' } }}
                    value={paddingScheme}
                />
                <Group gap="xs">
                    <Text fw={500} size="sm">
                        {t('anytls.page.component.default-certificate')}
                    </Text>
                    <Badge
                        color={view.config.hasDefaultCertificate ? 'teal' : 'gray'}
                        variant="light"
                    >
                        {view.config.hasDefaultCertificate
                            ? t('anytls.page.component.certificate-set')
                            : t('anytls.page.component.certificate-not-set')}
                    </Badge>
                </Group>
                <Text c="dimmed" size="xs">
                    {t('anytls.page.component.default-certificate-description')}
                </Text>
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                    <Textarea
                        autosize
                        label={t('anytls.page.component.certificate-pem')}
                        maxRows={6}
                        minRows={2}
                        onChange={(event) => setCertificatePem(event.currentTarget.value)}
                        placeholder="-----BEGIN CERTIFICATE-----"
                        styles={{ input: { fontFamily: 'monospace' } }}
                        value={certificatePem}
                    />
                    <Textarea
                        autosize
                        error={pemIncomplete ? t('anytls.page.component.pem-incomplete') : null}
                        label={t('anytls.page.component.key-pem')}
                        maxRows={6}
                        minRows={2}
                        onChange={(event) => setKeyPem(event.currentTarget.value)}
                        placeholder="-----BEGIN PRIVATE KEY-----"
                        styles={{ input: { fontFamily: 'monospace' } }}
                        value={keyPem}
                    />
                </SimpleGrid>
                <Group>
                    <Button
                        disabled={!!portError || pemIncomplete}
                        loading={isSaving}
                        onClick={() => void handleSave()}
                    >
                        {t('anytls.page.component.save-and-sync')}
                    </Button>
                    <Button
                        leftSection={<TbRefresh size={16} />}
                        loading={isRestarting}
                        onClick={() => void restartAnytls({}).then(() => onInvalidate())}
                        variant="light"
                    >
                        {t('anytls.page.component.reconcile-sidecars')}
                    </Button>
                </Group>
                <Group gap="xs">
                    <Badge color={view.config.enabled ? 'teal' : 'gray'} variant="light">
                        {view.config.enabled
                            ? t('anytls.page.component.state-enabled')
                            : t('anytls.page.component.state-disabled')}
                    </Badge>
                    <Text c="dimmed" size="sm">
                        {t('anytls.page.component.status-line', {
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
