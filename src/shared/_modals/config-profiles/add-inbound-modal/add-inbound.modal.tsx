import NiceModal, { useModal } from '@ebay/nice-modal-react'
import {
    ActionIcon,
    Alert,
    Button,
    Code,
    Divider,
    Grid,
    Group,
    Loader,
    NumberInput,
    PasswordInput,
    ScrollArea,
    SegmentedControl,
    Select,
    SimpleGrid,
    Stack,
    TagsInput,
    Text,
    TextInput,
    Tooltip,
    UnstyledButton
} from '@mantine/core'
import { GetConfigProfilesCommand } from '@remnawave/backend-contract'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
    TbAlertTriangle,
    TbArrowUpRight,
    TbCheck,
    TbPlugConnected,
    TbRefresh
} from 'react-icons/tb'
import { useNavigate } from 'react-router'

import { useNiceMantineModal } from '@shared/_modals/use-nice-modal'
import {
    configProfilesQueryKeys,
    useGetConfigProfile,
    useGetConfigProfiles,
    useUpdateConfigProfile
} from '@shared/api/hooks'
import { queryClient } from '@shared/api/query-client'
import { ROUTES } from '@shared/constants'
import { CompoundModalShared } from '@shared/ui/compound-modal/compound-modal.shared'
import { AnytlsIcon, AwgIcon, MieruIcon, NaiveIcon, OlcrtcIcon, QwdttIcon } from '@shared/ui/logos'
import { BaseOverlayHeader } from '@shared/ui/overlays/base-overlay-header'
import {
    appendInboundToProfile,
    buildInboundFromTemplate,
    createDefaultFormValues,
    deriveRealityPublicKeyFromString,
    generateRealityKeyPair,
    generateShortId,
    generateSs2022Key,
    getInboundTags,
    IInboundFormValues,
    INBOUND_TEMPLATES,
    IValidationIssue,
    parseProfileJson,
    SS_CLASSIC_METHODS,
    TInboundTemplateId,
    TSsClassicMethod,
    validateInbound,
    validateInboundAgainstProfile,
    XHTTP_MODES
} from '@shared/utils/xray-inbound'
import { Cdn4gTemplatePanel } from './cdn4g-template.panel'
import { InboundTemplatePanel } from './inbound-template.panel'
import {
    getLetsEncryptFilePair,
    getProfileTlsFilePairs
} from '@shared/utils/xray-inbound/tls-path-suggestions'

type TProfile = GetConfigProfilesCommand.Response['response']['configProfiles'][number]

interface IProps {
    profile: TProfile
}

const SIDECAR_LINKS = [
    { id: 'qwdtt', Icon: QwdttIcon, route: ROUTES.DASHBOARD.MANAGEMENT.QWDTT },
    { id: 'awg', Icon: AwgIcon, route: ROUTES.DASHBOARD.MANAGEMENT.AWG },
    { id: 'olcrtc', Icon: OlcrtcIcon, route: ROUTES.DASHBOARD.MANAGEMENT.OLCRTC },
    { id: 'anytls', Icon: AnytlsIcon, route: ROUTES.DASHBOARD.MANAGEMENT.ANYTLS },
    { id: 'naive', Icon: NaiveIcon, route: ROUTES.DASHBOARD.MANAGEMENT.NAIVE },
    { id: 'mieru', Icon: MieruIcon, route: ROUTES.DASHBOARD.MANAGEMENT.MIERU }
] as const

const GROUP_ORDER = ['vless', 'trojan', 'shadowsocks', 'hysteria'] as const

function normalizeConfig(config: unknown): unknown {
    if (typeof config === 'string') {
        const parsed = parseProfileJson(config)
        return parsed.config ?? config
    }
    return config
}

export const AddInboundModal = NiceModal.create((props: IProps) => {
    const { profile } = props
    const modal = useModal()
    const { modalProps, hide } = useNiceMantineModal({ modal })
    const { t } = useTranslation()
    const navigate = useNavigate()

    const {
        data: freshProfile,
        isLoading: isProfileLoading,
        isError: isProfileError
    } = useGetConfigProfile({
        route: { uuid: profile.uuid },
        rQueryParams: { staleTime: 0, refetchOnMount: 'always' }
    })
    const { data: allProfiles } = useGetConfigProfiles()

    const profileConfig = useMemo(
        () => normalizeConfig((freshProfile ?? profile).config),
        [freshProfile, profile]
    )

    const profileTlsPairs = useMemo(() => getProfileTlsFilePairs(profileConfig), [profileConfig])

    const otherProfileConfigs = useMemo(
        () =>
            (allProfiles?.configProfiles ?? [])
                .filter((item) => item.uuid !== profile.uuid)
                .map((item) => normalizeConfig(item.config)),
        [allProfiles, profile.uuid]
    )

    const usedTags = useMemo(() => {
        const tags = new Set<string>(getInboundTags(profileConfig))
        for (const other of otherProfileConfigs) {
            for (const tag of getInboundTags(other)) tags.add(tag)
        }
        return tags
    }, [profileConfig, otherProfileConfigs])

    const [mode, setMode] = useState<'xray' | 'cdn4g'>('xray')
    const [xrayMode, setXrayMode] = useState<'full' | 'json'>('full')
    const [templateId, setTemplateId] = useState<TInboundTemplateId>(INBOUND_TEMPLATES[0].id)
    const template =
        INBOUND_TEMPLATES.find((item) => item.id === templateId) ?? INBOUND_TEMPLATES[0]

    const [values, setValues] = useState<IInboundFormValues>(() =>
        createDefaultFormValues(INBOUND_TEMPLATES[0], [])
    )
    const [tagTouched, setTagTouched] = useState(false)

    const updateValues = (patch: Partial<IInboundFormValues>) =>
        setValues((prev) => ({ ...prev, ...patch }))

    const handleSelectTemplate = (id: TInboundTemplateId) => {
        const next = INBOUND_TEMPLATES.find((item) => item.id === id)
        if (!next) return
        setMode('xray')
        setTemplateId(id)
        setValues((prev) => {
            const defaults = createDefaultFormValues(next, usedTags)
            return {
                ...defaults,
                tag: tagTouched ? prev.tag : defaults.tag,
                // Keep generated secrets when switching between templates of the same kind.
                realityKeys: prev.realityKeys,
                shortIds: prev.shortIds,
                ss2022Password: prev.ss2022Password
            }
        })
    }

    // Suggest a free tag once the profile is loaded (if the user has not typed one).
    const effectiveValues = useMemo<IInboundFormValues>(() => {
        if (tagTouched) return values
        return { ...values, tag: createDefaultFormValues(template, usedTags).tag }
    }, [values, tagTouched, template, usedTags])

    const letsEncryptPaths = getLetsEncryptFilePair(effectiveValues.tlsServerName)
    const currentProfileTlsPair = profileTlsPairs.findIndex(
        (pair) =>
            pair.certificateFile === effectiveValues.certificateFile &&
            pair.keyFile === effectiveValues.keyFile
    )

    const inbound = useMemo(
        () => buildInboundFromTemplate(template, effectiveValues),
        [template, effectiveValues]
    )

    const issues = useMemo<IValidationIssue[]>(() => {
        const list = [
            ...validateInbound(inbound),
            ...validateInboundAgainstProfile(profileConfig, inbound, { otherProfileConfigs })
        ]
        const seen = new Set<string>()
        return list.filter((issue) => {
            const key = `${issue.code}:${JSON.stringify(issue.params ?? {})}`
            if (seen.has(key)) return false
            seen.add(key)
            return true
        })
    }, [inbound, profileConfig, otherProfileConfigs])

    const issueText = (issue: IValidationIssue) =>
        t(`add-inbound-modal.errors.${issue.code}`, issue.params ?? {})

    const fieldError = (field: NonNullable<IValidationIssue['field']>) => {
        const issue = issues.find((item) => item.field === field)
        return issue ? issueText(issue) : undefined
    }

    const generalIssues = issues.filter((issue) => !issue.field || issue.field === 'profile')

    const { mutate: updateConfigProfile, isPending } = useUpdateConfigProfile({
        mutationFns: {
            onSuccess: () => {
                queryClient.invalidateQueries({
                    queryKey: configProfilesQueryKeys._def
                })
                hide()
            }
        }
    })

    const handleSubmit = () => {
        if (issues.length > 0 || isProfileLoading) return
        const nextConfig = appendInboundToProfile(profileConfig, inbound)
        updateConfigProfile({
            variables: {
                uuid: profile.uuid,
                config: nextConfig
            }
        })
    }

    const handleSidecar = (route: string) => {
        hide()
        navigate(route)
    }

    const preview = JSON.stringify(inbound, null, 2)
    const canSubmit = issues.length === 0 && !isProfileLoading && !isProfileError

    return (
        <CompoundModalShared
            buttons={
                mode === 'xray' && xrayMode === 'json' ? (
                <Tooltip label={t('add-inbound-modal.add')}>
                    <ActionIcon
                        color="teal"
                        disabled={!canSubmit}
                        loading={isPending}
                        onClick={handleSubmit}
                        size="lg"
                        variant="soft"
                    >
                        <TbCheck size={20} />
                    </ActionIcon>
                </Tooltip>
                ) : null
            }
            modalProps={{ ...modalProps, size: 'xl' }}
            title={
                <BaseOverlayHeader
                    iconColor="teal"
                    IconComponent={TbPlugConnected}
                    iconVariant="soft"
                    subtitle={profile.name}
                    title={t('add-inbound-modal.title')}
                />
            }
        >
            <Stack gap="md">
                {isProfileLoading && (
                    <Group gap="xs">
                        <Loader size="xs" />
                        <Text c="dimmed" size="sm">
                            {t('add-inbound-modal.loading-profile')}
                        </Text>
                    </Group>
                )}

                <div>
                    <Text fw={600} mb="xs" size="sm">
                        {t('add-inbound-modal.xray-templates')}
                    </Text>
                    <Stack gap="sm">
                        {GROUP_ORDER.map((group) => (
                            <div key={group}>
                                <Text c="dimmed" mb={4} size="xs" tt="uppercase">
                                    {t(`add-inbound-modal.groups.${group}`)}
                                </Text>
                                <SimpleGrid cols={{ base: 2, sm: 3, md: 4 }} spacing="xs">
                                    {INBOUND_TEMPLATES.filter((item) => item.group === group).map(
                                        (item) => {
                                            const active = mode === 'xray' && item.id === templateId
                                            return (
                                                <UnstyledButton
                                                    key={item.id}
                                                    onClick={() => handleSelectTemplate(item.id)}
                                                    style={{
                                                        border: `1px solid ${
                                                            active
                                                                ? 'var(--mantine-color-teal-6)'
                                                                : 'rgba(255, 255, 255, 0.08)'
                                                        }`,
                                                        borderRadius: 8,
                                                        padding: '8px 10px',
                                                        background: active
                                                            ? 'rgba(32, 201, 151, 0.08)'
                                                            : 'rgba(255, 255, 255, 0.02)'
                                                    }}
                                                >
                                                    <Text fw={active ? 600 : 400} size="sm">
                                                        {t(
                                                            `add-inbound-modal.templates.${item.id}`
                                                        )}
                                                    </Text>
                                                </UnstyledButton>
                                            )
                                        }
                                    )}
                                </SimpleGrid>
                            </div>
                        ))}
                        <div>
                            <Text c="dimmed" mb={4} size="xs" tt="uppercase">
                                {t('add-inbound-modal.groups.cdn4g')}
                            </Text>
                            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="xs">
                                <UnstyledButton
                                    onClick={() => setMode('cdn4g')}
                                    style={{
                                        border: `1px solid ${
                                            mode === 'cdn4g'
                                                ? 'var(--mantine-color-teal-6)'
                                                : 'rgba(255, 255, 255, 0.08)'
                                        }`,
                                        borderRadius: 8,
                                        padding: '8px 10px',
                                        background:
                                            mode === 'cdn4g'
                                                ? 'rgba(32, 201, 151, 0.08)'
                                                : 'rgba(255, 255, 255, 0.02)'
                                    }}
                                >
                                    <Text fw={mode === 'cdn4g' ? 600 : 400} size="sm">
                                        {t('add-inbound-modal.templates.cdn4g-mws')}
                                    </Text>
                                    <Text c="dimmed" size="xs">
                                        {t('add-inbound-modal.cdn4g-subtitle')}
                                    </Text>
                                </UnstyledButton>
                            </SimpleGrid>
                        </div>
                    </Stack>
                    <Text c="dimmed" mt="xs" size="xs">
                        {t('add-inbound-modal.vmess-note')}
                    </Text>
                </div>

                <Divider />

                {mode === 'xray' && (
                    <SegmentedControl
                        data={[
                            { value: 'full', label: t('add-inbound-modal.mode-full') },
                            { value: 'json', label: t('add-inbound-modal.mode-json') }
                        ]}
                        fullWidth
                        onChange={(v) => setXrayMode(v as 'full' | 'json')}
                        value={xrayMode}
                    />
                )}

                {mode === 'cdn4g' ? (
                    <Cdn4gTemplatePanel
                        onMutated={() => {
                            queryClient.invalidateQueries({
                                queryKey: configProfilesQueryKeys._def
                            })
                        }}
                        profileName={profile.name}
                        profileUuid={profile.uuid}
                    />
                ) : xrayMode === 'full' ? (
                    <InboundTemplatePanel
                        onMutated={() => {
                            queryClient.invalidateQueries({
                                queryKey: configProfilesQueryKeys._def
                            })
                        }}
                        profileName={profile.name}
                        profileUuid={profile.uuid}
                        templateId={templateId}
                    />
                ) : (
                <>
                <Grid gap="sm">
                    <Grid.Col span={{ base: 12, sm: 8 }}>
                        <TextInput
                            error={fieldError('tag')}
                            label={t('add-inbound-modal.fields.tag')}
                            onChange={(event) => {
                                setTagTouched(true)
                                updateValues({ tag: event.currentTarget.value })
                            }}
                            required
                            value={effectiveValues.tag}
                        />
                    </Grid.Col>
                    <Grid.Col span={{ base: 12, sm: 4 }}>
                        <NumberInput
                            allowDecimal={false}
                            error={fieldError('port')}
                            label={t('common.field.port')}
                            max={65535}
                            min={1}
                            onChange={(value) => updateValues({ port: value })}
                            required
                            value={effectiveValues.port}
                        />
                    </Grid.Col>
                    <Grid.Col span={{ base: 12, sm: 6 }}>
                        <TextInput
                            label={t('add-inbound-modal.fields.listen')}
                            onChange={(event) =>
                                updateValues({ listen: event.currentTarget.value })
                            }
                            value={effectiveValues.listen}
                        />
                    </Grid.Col>

                    {template.path && (
                        <>
                            <Grid.Col span={{ base: 12, sm: 6 }}>
                                <TextInput
                                    label={t('add-inbound-modal.fields.path')}
                                    onChange={(event) =>
                                        updateValues({ path: event.currentTarget.value })
                                    }
                                    value={effectiveValues.path}
                                />
                            </Grid.Col>
                            <Grid.Col span={{ base: 12, sm: 6 }}>
                                <TextInput
                                    label={t('add-inbound-modal.fields.host')}
                                    onChange={(event) =>
                                        updateValues({ host: event.currentTarget.value })
                                    }
                                    value={effectiveValues.host}
                                />
                            </Grid.Col>
                        </>
                    )}

                    {(template.id === 'vless-xhttp' || template.id === 'vless-xhttp-reality') && (
                        <Grid.Col span={{ base: 12, sm: 6 }}>
                            <Select
                                allowDeselect={false}
                                data={[...XHTTP_MODES]}
                                label={t('add-inbound-modal.fields.xhttp-mode')}
                                onChange={(value) => value && updateValues({ xhttpMode: value })}
                                value={effectiveValues.xhttpMode}
                            />
                        </Grid.Col>
                    )}

                    {template.grpcServiceName && (
                        <Grid.Col span={{ base: 12, sm: 6 }}>
                            <TextInput
                                label={t('add-inbound-modal.fields.grpc-service-name')}
                                onChange={(event) =>
                                    updateValues({ grpcServiceName: event.currentTarget.value })
                                }
                                value={effectiveValues.grpcServiceName}
                            />
                        </Grid.Col>
                    )}

                    {template.reality && (
                        <>
                            <Grid.Col span={{ base: 12, sm: 6 }}>
                                <TextInput
                                    error={fieldError('realityTarget')}
                                    label={t('add-inbound-modal.fields.reality-target')}
                                    onChange={(event) =>
                                        updateValues({ realityTarget: event.currentTarget.value })
                                    }
                                    placeholder="www.google.com:443"
                                    required
                                    value={effectiveValues.realityTarget}
                                />
                            </Grid.Col>
                            <Grid.Col span={{ base: 12, sm: 6 }}>
                                <TagsInput
                                    error={fieldError('serverNames')}
                                    label={t('add-inbound-modal.fields.server-names')}
                                    onChange={(value) => updateValues({ serverNames: value })}
                                    required
                                    value={effectiveValues.serverNames}
                                />
                            </Grid.Col>
                            <Grid.Col span={12}>
                                <Group align="flex-end" gap="xs" wrap="nowrap">
                                    <PasswordInput
                                        error={fieldError('privateKey')}
                                        label={t('add-inbound-modal.fields.reality-private-key')}
                                        onChange={(event) =>
                                            updateValues({
                                                realityKeys: {
                                                    ...effectiveValues.realityKeys,
                                                    privateKey: event.currentTarget.value
                                                }
                                            })
                                        }
                                        style={{ flex: 1 }}
                                        value={effectiveValues.realityKeys.privateKey}
                                    />
                                    <Tooltip label={t('add-inbound-modal.regenerate')}>
                                        <ActionIcon
                                            onClick={() =>
                                                updateValues({
                                                    realityKeys: generateRealityKeyPair()
                                                })
                                            }
                                            size="lg"
                                            variant="light"
                                        >
                                            <TbRefresh size={18} />
                                        </ActionIcon>
                                    </Tooltip>
                                </Group>
                            </Grid.Col>
                            <Grid.Col span={12}>
                                <TextInput
                                    description={t(
                                        'add-inbound-modal.fields.reality-public-key-description'
                                    )}
                                    label={t('add-inbound-modal.fields.reality-public-key')}
                                    readOnly
                                    value={deriveRealityPublicKeyFromString(
                                        effectiveValues.realityKeys.privateKey
                                    )}
                                />
                            </Grid.Col>
                            <Grid.Col span={12}>
                                <Group align="flex-end" gap="xs" wrap="nowrap">
                                    <TagsInput
                                        error={fieldError('shortIds')}
                                        label="shortIds"
                                        onChange={(value) => updateValues({ shortIds: value })}
                                        style={{ flex: 1 }}
                                        value={effectiveValues.shortIds}
                                    />
                                    <Tooltip label={t('add-inbound-modal.regenerate')}>
                                        <ActionIcon
                                            onClick={() =>
                                                updateValues({ shortIds: [generateShortId()] })
                                            }
                                            size="lg"
                                            variant="light"
                                        >
                                            <TbRefresh size={18} />
                                        </ActionIcon>
                                    </Tooltip>
                                </Group>
                            </Grid.Col>
                        </>
                    )}

                    {template.tls && (
                        <>
                            <Grid.Col span={12}>
                                <Stack gap="xs">
                                    <Text c="dimmed" size="xs">
                                        {t('add-inbound-modal.tls-paths.node-description')}
                                    </Text>
                                    {profileTlsPairs.length > 0 && (
                                        <Select
                                            data={profileTlsPairs.map((pair, index) => ({
                                                label: pair.label,
                                                value: String(index)
                                            }))}
                                            label={t('add-inbound-modal.tls-paths.profile-label')}
                                            onChange={(value) => {
                                                if (value === null) return

                                                const pair = profileTlsPairs[Number(value)]
                                                if (pair) {
                                                    updateValues({
                                                        certificateFile: pair.certificateFile,
                                                        keyFile: pair.keyFile
                                                    })
                                                }
                                            }}
                                            placeholder={t(
                                                'add-inbound-modal.tls-paths.profile-placeholder'
                                            )}
                                            searchable
                                            value={
                                                currentProfileTlsPair < 0
                                                    ? null
                                                    : String(currentProfileTlsPair)
                                            }
                                        />
                                    )}
                                    <Button
                                        onClick={() => updateValues(letsEncryptPaths)}
                                        size="sm"
                                        type="button"
                                        variant="light"
                                    >
                                        {t('add-inbound-modal.tls-paths.lets-encrypt')}
                                    </Button>
                                </Stack>
                            </Grid.Col>
                            <Grid.Col span={{ base: 12, sm: 6 }}>
                                <TextInput
                                    error={fieldError('certificateFile')}
                                    label={t('add-inbound-modal.fields.certificate-file')}
                                    onChange={(event) =>
                                        updateValues({
                                            certificateFile: event.currentTarget.value
                                        })
                                    }
                                    placeholder={letsEncryptPaths.certificateFile}
                                    required
                                    value={effectiveValues.certificateFile}
                                />
                            </Grid.Col>
                            <Grid.Col span={{ base: 12, sm: 6 }}>
                                <TextInput
                                    label={t('add-inbound-modal.fields.key-file')}
                                    onChange={(event) =>
                                        updateValues({ keyFile: event.currentTarget.value })
                                    }
                                    placeholder={letsEncryptPaths.keyFile}
                                    required
                                    value={effectiveValues.keyFile}
                                />
                            </Grid.Col>
                            <Grid.Col span={{ base: 12, sm: 6 }}>
                                <TextInput
                                    label={t('add-inbound-modal.fields.tls-server-name')}
                                    onChange={(event) =>
                                        updateValues({ tlsServerName: event.currentTarget.value })
                                    }
                                    value={effectiveValues.tlsServerName}
                                />
                            </Grid.Col>
                        </>
                    )}

                    {template.ss2022 && (
                        <Grid.Col span={12}>
                            <Group align="flex-end" gap="xs" wrap="nowrap">
                                <PasswordInput
                                    description={t('add-inbound-modal.fields.ss2022-description')}
                                    error={fieldError('ssPassword')}
                                    label={t('add-inbound-modal.fields.ss2022-password')}
                                    onChange={(event) =>
                                        updateValues({ ss2022Password: event.currentTarget.value })
                                    }
                                    style={{ flex: 1 }}
                                    value={effectiveValues.ss2022Password}
                                />
                                <Tooltip label={t('add-inbound-modal.regenerate')}>
                                    <ActionIcon
                                        onClick={() =>
                                            updateValues({ ss2022Password: generateSs2022Key(32) })
                                        }
                                        size="lg"
                                        variant="light"
                                    >
                                        <TbRefresh size={18} />
                                    </ActionIcon>
                                </Tooltip>
                            </Group>
                        </Grid.Col>
                    )}

                    {template.ssClassic && (
                        <Grid.Col span={{ base: 12, sm: 6 }}>
                            <Select
                                allowDeselect={false}
                                data={[...SS_CLASSIC_METHODS]}
                                label={t('add-inbound-modal.fields.ss-method')}
                                onChange={(value) =>
                                    value &&
                                    updateValues({ ssClassicMethod: value as TSsClassicMethod })
                                }
                                value={effectiveValues.ssClassicMethod}
                            />
                        </Grid.Col>
                    )}
                </Grid>

                {generalIssues.length > 0 && (
                    <Alert color="red" icon={<TbAlertTriangle size={18} />} variant="light">
                        {generalIssues.map((issue) => (
                            <Text key={issue.code} size="sm">
                                {issueText(issue)}
                            </Text>
                        ))}
                    </Alert>
                )}

                <div>
                    <Text fw={600} mb={4} size="sm">
                        {t('add-inbound-modal.preview')}
                    </Text>
                    <ScrollArea.Autosize mah={260}>
                        <Code block>{preview}</Code>
                    </ScrollArea.Autosize>
                </div>

                <Divider />

                <div>
                    <Text fw={600} size="sm">
                        {t('add-inbound-modal.sidecar-title')}
                    </Text>
                    <Text c="dimmed" mb="xs" size="xs">
                        {t('add-inbound-modal.sidecar-description')}
                    </Text>
                    <SimpleGrid cols={{ base: 2, sm: 3 }} spacing="xs">
                        {SIDECAR_LINKS.map(({ id, Icon, route }) => (
                            <Button
                                justify="space-between"
                                key={id}
                                leftSection={<Icon size={16} />}
                                onClick={() => handleSidecar(route)}
                                rightSection={<TbArrowUpRight size={14} />}
                                variant="default"
                            >
                                {t(`constants.${id}`)}
                            </Button>
                        ))}
                    </SimpleGrid>
                </div>

                <Group justify="flex-end">
                    <Button onClick={hide} variant="subtle">
                        {t('common.action.cancel')}
                    </Button>
                    <Button
                        color="teal"
                        disabled={!canSubmit}
                        loading={isPending}
                        onClick={handleSubmit}
                    >
                        {t('add-inbound-modal.add')}
                    </Button>
                </Group>
                </>
                )}
            </Stack>
        </CompoundModalShared>
    )
})
