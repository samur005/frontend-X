import { CloneHostFeature } from '@features/ui/dashboard/hosts/clone-host'
import { DeleteHostFeature } from '@features/ui/dashboard/hosts/delete-host'
import { HostSelectInboundFeature } from '@features/ui/dashboard/hosts/host-select-inbound/host-select-inbound.feature'
import {
    ActionIcon,
    Button,
    Group,
    Popover,
    NumberInput,
    SegmentedControl,
    Stack,
    Text,
    TextInput
} from '@mantine/core'
import {
    CreateHostCommand,
    UpdateHostCommand,
    UpdateManyHostsCommand
} from '@remnawave/backend-contract'
import { INTERNAL_SQUADS_MODE, SECURITY_LAYERS } from '@remnawave/backend-contract'
import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { HiQuestionMarkCircle } from 'react-icons/hi'
import { PiFloppyDiskDuotone } from 'react-icons/pi'

import { ANYTLS_DEFAULT_PORT } from '@shared/api/anytls-contract'
import { AWG_DEFAULT_PORT } from '@shared/api/awg-contract'
import { MIERU_DEFAULT_PORT } from '@shared/api/mieru-contract'
import { NAIVE_DEFAULT_PORT } from '@shared/api/naive-contract'
import { useIsMobile } from '@shared/hooks'
import { DrawerFooter } from '@shared/ui/drawer-footer'
import {
    AnytlsIcon,
    AwgIcon,
    MieruIcon,
    NaiveIcon,
    OlcrtcIcon,
    QwdttIcon,
    XrayLogo
} from '@shared/ui/logos'
import { TemplateInfoPopoverShared } from '@shared/ui/popovers'
import { PopoverWithInfoShared } from '@shared/ui/popovers/popover-with-info'
import { SectionCard } from '@shared/ui/section-card'

import { AnytlsHostSection } from './anytls/anytls-host-section'
import { AwgHostSection } from './awg/awg-host-section'
import { HostVisibility } from './host-visibility'
import { IProps } from './interfaces'
import { getHostJsonFields } from './json-fields'
import { MieruHostSection } from './mieru/mieru-host-section'
import { NaiveHostSection } from './naive/naive-host-section'
import { OlcrtcHostSection } from './olcrtc/olcrtc-host-section'
import {
    HostFormDataProvider,
    HostOptionsProvider,
    HostOptionsSection,
    IHostFormData
} from './options'
import { QwdttHostSection } from './qwdtt/qwdtt-host-section'

/**
 * AWG hosts are WireGuard profiles: TLS, transport and Xray/Mihomo-only options
 * do not apply, so they are hidden from the options picker.
 */
const AWG_HIDDEN_HOST_OPTIONS = [
    'nodes',
    'sni',
    'overrideSniFromAddress',
    'keepSniBlank',
    'securityLayer',
    'fingerprint',
    'vlessRouteId',
    'host',
    'path',
    'alpn',
    'xrayJsonTemplateUuid',
    'mapper',
    'muxParams',
    'finalMask',
    'xhttpExtraParams',
    'sockoptParams',
    'pinnedPeerCertSha256',
    'verifyPeerCertByName',
    'mihomoX25519',
    'mihomoIpVersion'
]
const QWDTT_HIDDEN_HOST_OPTIONS = ['nodes']
/**
 * AnyTLS hosts are anytls:// links: SNI, ALPN and the insecure flag come from
 * the AnyTLS server settings, and Xray/Mihomo-only options do not apply.
 */
const ANYTLS_HIDDEN_HOST_OPTIONS = AWG_HIDDEN_HOST_OPTIONS
/** olcRTC hosts only carry a name and squads: the client joins the call room. */
const OLCRTC_HIDDEN_HOST_OPTIONS = AWG_HIDDEN_HOST_OPTIONS
/** naive hosts are naive+https:// links: TLS comes from the naive server settings. */
const NAIVE_HIDDEN_HOST_OPTIONS = AWG_HIDDEN_HOST_OPTIONS
/** mieru hosts are mierus:// links: transport and traffic pattern come from the mieru server. */
const MIERU_HIDDEN_HOST_OPTIONS = AWG_HIDDEN_HOST_OPTIONS
const NO_HIDDEN_HOST_OPTIONS: string[] = []

function HostTypeLabel(props: { children: React.ReactNode; icon: React.ReactNode }) {
    return (
        <Group gap={6} justify="center" style={{ minWidth: 0 }} wrap="nowrap">
            {props.icon}
            <span style={{ minWidth: 0, overflowWrap: 'anywhere', whiteSpace: 'normal' }}>
                {props.children}
            </span>
        </Group>
    )
}

export const BaseHostForm = <
    T extends
        | CreateHostCommand.RequestBody
        | UpdateHostCommand.RequestBody
        | UpdateManyHostsCommand.RequestBody
>(
    props: IProps<T>
) => {
    const {
        form,
        handleSubmit,
        configProfiles,
        isSubmitting,
        nodes,
        internalSquads,
        isBulkEdit,
        subscriptionTemplates,
        hostTags,
        removeRequiredFields,
        responseRules,
        hostUuid
    } = props

    const { i18n, t } = useTranslation()
    const isMobile = useIsMobile()
    const [internalSquadsMode, setInternalSquadsMode] = useState(
        () => form.getValues().internalSquads?.mode
    )

    const watchInternalSquadsMode = useCallback(
        ({ value }: { value: unknown }) =>
            setInternalSquadsMode(
                value as (typeof INTERNAL_SQUADS_MODE)[keyof typeof INTERNAL_SQUADS_MODE]
            ),
        []
    )

    form.watch('internalSquads.mode', watchInternalSquadsMode)

    const isAllowOnlyInternalSquads = internalSquadsMode === INTERNAL_SQUADS_MODE.ALLOW_ONLY
    const { error: _internalSquadsModeError, ...internalSquadsModeProps } =
        form.getInputProps('internalSquads.mode')

    const hostJsonFields = useMemo(() => getHostJsonFields(t), [t])

    // Remnawave-X: qWDTT / AWG host types (no Xray inbound, exactly one node).
    const anyForm = form as unknown as {
        getValues: () => Record<string, unknown>
        setFieldValue: (path: string, value: unknown) => void
        setValues: (values: Record<string, unknown>) => void
        setDirty: (values: Record<string, boolean>) => void
        setTouched: (values: Record<string, boolean>) => void
    }
    const [isQwdtt, setIsQwdtt] = useState(() => Boolean(anyForm.getValues().isQwdtt))
    const [isAwg, setIsAwg] = useState(() => Boolean(anyForm.getValues().isAwg))
    const [isOlcrtc, setIsOlcrtc] = useState(() => Boolean(anyForm.getValues().isOlcrtc))
    const [isAnytls, setIsAnytls] = useState(() => Boolean(anyForm.getValues().isAnytls))
    const [isNaive, setIsNaive] = useState(() => Boolean(anyForm.getValues().isNaive))
    const [isMieru, setIsMieru] = useState(() => Boolean(anyForm.getValues().isMieru))
    const isSidecar = isQwdtt || isAwg || isOlcrtc || isAnytls || isNaive || isMieru
    const hostKind = isMieru
        ? 'mieru'
        : isNaive
          ? 'naive'
          : isAnytls
            ? 'anytls'
            : isOlcrtc
              ? 'olcrtc'
              : isAwg
                ? 'awg'
                : isQwdtt
                  ? 'qwdtt'
                  : 'xray'
    const [qwdttNode, setQwdttNode] = useState<null | string>(() => {
        const current = anyForm.getValues().nodes as string[] | undefined
        return current && current.length > 0 ? current[0] : null
    })
    const [qwdttAddress, setQwdttAddress] = useState<string | undefined>(
        () => anyForm.getValues().address as string | undefined
    )
    const [qwdttPort, setQwdttPort] = useState<number | undefined>(
        () => anyForm.getValues().port as number | undefined
    )
    form.watch('isQwdtt' as never, ({ value }: { value: unknown }) => setIsQwdtt(Boolean(value)))
    form.watch('isAwg' as never, ({ value }: { value: unknown }) => setIsAwg(Boolean(value)))
    form.watch('isOlcrtc' as never, ({ value }: { value: unknown }) => setIsOlcrtc(Boolean(value)))
    form.watch('isAnytls' as never, ({ value }: { value: unknown }) => setIsAnytls(Boolean(value)))
    form.watch('isNaive' as never, ({ value }: { value: unknown }) => setIsNaive(Boolean(value)))
    form.watch('isMieru' as never, ({ value }: { value: unknown }) => setIsMieru(Boolean(value)))
    form.watch('address' as never, ({ value }: { value: unknown }) =>
        setQwdttAddress(value as string | undefined)
    )
    form.watch('port' as never, ({ value }: { value: unknown }) =>
        setQwdttPort(value as number | undefined)
    )
    form.watch('nodes' as never, ({ value }: { value: unknown }) => {
        const list = value as string[] | undefined
        setQwdttNode(list && list.length > 0 ? list[0] : null)
    })

    const markDirty = (...keys: string[]) => {
        const flags = Object.fromEntries(keys.map((key) => [key, true]))
        anyForm.setTouched(flags)
        anyForm.setDirty(flags)
    }

    const switchHostType = (value: string) => {
        const values = anyForm.getValues()
        if (
            value === 'qwdtt' ||
            value === 'awg' ||
            value === 'olcrtc' ||
            value === 'anytls' ||
            value === 'naive' ||
            value === 'mieru'
        ) {
            const wasSidecar =
                Boolean(values.isQwdtt) ||
                Boolean(values.isAwg) ||
                Boolean(values.isOlcrtc) ||
                Boolean(values.isAnytls) ||
                Boolean(values.isNaive) ||
                Boolean(values.isMieru)
            anyForm.setFieldValue('isQwdtt', value === 'qwdtt')
            anyForm.setFieldValue('isAwg', value === 'awg')
            anyForm.setFieldValue('isOlcrtc', value === 'olcrtc')
            anyForm.setFieldValue('isAnytls', value === 'anytls')
            anyForm.setFieldValue('isNaive', value === 'naive')
            anyForm.setFieldValue('isMieru', value === 'mieru')
            anyForm.setFieldValue('inbound', undefined)
            const currentNodes = (values.nodes as string[] | undefined) ?? []
            anyForm.setFieldValue('nodes', currentNodes.slice(0, 1))
            // Default sidecar port, unless the admin already set one for this type.
            // olcRTC does not use the host port (clients join the call room).
            const defaultPort =
                value === 'awg'
                    ? AWG_DEFAULT_PORT
                    : value === 'anytls'
                      ? ANYTLS_DEFAULT_PORT
                      : value === 'naive'
                        ? NAIVE_DEFAULT_PORT
                        : value === 'mieru'
                          ? MIERU_DEFAULT_PORT
                          : value === 'olcrtc'
                            ? 443
                            : 56000
            if (
                !values.port ||
                !wasSidecar ||
                values.port === 56000 ||
                values.port === AWG_DEFAULT_PORT ||
                values.port === ANYTLS_DEFAULT_PORT ||
                values.port === NAIVE_DEFAULT_PORT ||
                values.port === MIERU_DEFAULT_PORT ||
                value === 'olcrtc'
            ) {
                anyForm.setFieldValue('port', defaultPort)
            }
        } else {
            anyForm.setFieldValue('isQwdtt', false)
            anyForm.setFieldValue('isAwg', false)
            anyForm.setFieldValue('isOlcrtc', false)
            anyForm.setFieldValue('isAnytls', false)
            anyForm.setFieldValue('isNaive', false)
            anyForm.setFieldValue('isMieru', false)
            anyForm.setFieldValue('inbound', {
                configProfileUuid: '',
                configProfileInboundUuid: ''
            })
        }
        markDirty(
            'isQwdtt',
            'isAwg',
            'isOlcrtc',
            'isAnytls',
            'isNaive',
            'isMieru',
            'inbound',
            'nodes',
            'port'
        )
    }

    const selectQwdttNode = (nodeUuid: null | string) => {
        anyForm.setFieldValue('nodes', nodeUuid ? [nodeUuid] : [])
        markDirty('nodes')
    }

    const srrRuleNames = useMemo(
        () => [...new Set(responseRules.map((rule) => rule.name))],
        [responseRules]
    )

    const securityLayerLabels = {
        [SECURITY_LAYERS.TLS]: t('base-host-form.tls-transport-layer-security'),
        [SECURITY_LAYERS.NONE]: t('base-host-form.none'),
        [SECURITY_LAYERS.DEFAULT]: t('base-host-form.inbounds-default')
    }

    const resolveSelectedRawInbound = () => {
        const { inbound } = form.getValues()

        if (!inbound?.configProfileUuid || !inbound.configProfileInboundUuid) {
            return undefined
        }

        return configProfiles
            ?.find((configProfile) => configProfile.uuid === inbound.configProfileUuid)
            ?.inbounds.find(
                (profileInbound) => profileInbound.uuid === inbound.configProfileInboundUuid
            )?.rawInbound
    }

    const isXhttpExtraButtonDisabled = () => {
        const { inbound } = form.getValues()

        if (!inbound) {
            return true
        }

        if (!configProfiles || !inbound.configProfileInboundUuid || !inbound.configProfileUuid) {
            return true
        }

        return !configProfiles.some(
            (configProfile) =>
                configProfile.uuid === inbound.configProfileUuid &&
                configProfile.inbounds.some((inbound) => inbound.network === 'xhttp')
        )
    }

    const saveInbound = (inbound: string, configProfileUuid: string) => {
        form.setValues({
            isQwdtt: false,
            isAwg: false,
            isOlcrtc: false,
            isAnytls: false,
            isNaive: false,
            isMieru: false,
            inbound: {
                configProfileInboundUuid: inbound,
                configProfileUuid
            }
        } as unknown as Partial<T>)
        form.setTouched({
            configProfileInboundUuid: true,
            configProfileUuid: true
        })
        form.setDirty({
            configProfileInboundUuid: true,
            configProfileUuid: true
        })
    }

    const patternHoverCard = (showSingle = true, showMulti = true, showWildcard = true) => {
        return (
            <Popover shadow="md" width={300} withArrow>
                <Popover.Target>
                    <ActionIcon
                        aria-label={t('base-host-form.single-domain')}
                        color="gray"
                        size="xs"
                        variant="subtle"
                    >
                        <HiQuestionMarkCircle aria-hidden size={20} />
                    </ActionIcon>
                </Popover.Target>
                <Popover.Dropdown>
                    <Stack gap="md">
                        <Stack gap="sm">
                            {showSingle && (
                                <Stack gap={0}>
                                    <Text fw={600} mb={4} size="sm">
                                        {t('base-host-form.single-domain')}
                                    </Text>
                                    <Text c="dimmed" mb={6} size="xs">
                                        {t('base-host-form.default-mode-for-one-domain')}
                                    </Text>
                                    <Text c="blue" ff="monospace" size="xs">
                                        eu.node.com
                                    </Text>
                                </Stack>
                            )}

                            {showMulti && (
                                <Stack gap={0}>
                                    <Text fw={600} mb={4} size="sm">
                                        {t('base-host-form.multi-domain')}
                                    </Text>
                                    <Text c="dimmed" mb={6} size="xs">
                                        {t('base-host-form.multi-domain-description')}
                                    </Text>
                                    <Text c="blue" ff="monospace" size="xs">
                                        eu.node.com,us.node.com,au.node.com
                                    </Text>
                                </Stack>
                            )}

                            {showWildcard && (
                                <Stack gap={0}>
                                    <Text fw={600} mb={4} size="sm">
                                        {t('base-host-form.wildcard-domain')}
                                    </Text>
                                    <Text c="dimmed" mb={6} size="xs">
                                        {t('base-host-form.wildcard-domain-description')}
                                    </Text>
                                    <Text c="blue" ff="monospace" size="xs">
                                        *.node.com
                                    </Text>
                                </Stack>
                            )}
                        </Stack>
                    </Stack>
                </Popover.Dropdown>
            </Popover>
        )
    }

    const tagsInputProps = form.getInputProps('tags')

    const handleTagsChange = (value: string[]) => {
        tagsInputProps.onChange?.(value)

        form.setErrors((errors) =>
            Object.fromEntries(
                Object.entries(errors).filter(([key]) => key !== 'tags' && !key.startsWith('tags.'))
            )
        )
        form.validateField('tags')
    }

    const hostFormData: IHostFormData = {
        form,
        handleTagsChange,
        hostJsonFields,
        hostTags,
        internalSquads,
        internalSquadsModeProps,
        isAllowOnlyInternalSquads,
        isXhttpExtraButtonDisabled,
        language: i18n.language,
        nodes,
        patternHoverCard,
        resolveSelectedRawInbound,
        securityLayerLabels,
        srrRuleNames,
        subscriptionTemplates,
        tagsInputProps
    }

    return (
        <form onSubmit={handleSubmit}>
            <HostFormDataProvider value={hostFormData}>
                <HostOptionsProvider
                    form={form}
                    hideFields={
                        isMieru
                            ? MIERU_HIDDEN_HOST_OPTIONS
                            : isNaive
                              ? NAIVE_HIDDEN_HOST_OPTIONS
                              : isAnytls
                                ? ANYTLS_HIDDEN_HOST_OPTIONS
                                : isOlcrtc
                                  ? OLCRTC_HIDDEN_HOST_OPTIONS
                                  : isAwg
                                    ? AWG_HIDDEN_HOST_OPTIONS
                                    : isQwdtt
                                      ? QWDTT_HIDDEN_HOST_OPTIONS
                                      : NO_HIDDEN_HOST_OPTIONS
                    }
                    isBulkEdit={isBulkEdit}
                >
                    <Stack>
                        <SectionCard.Root>
                            <SectionCard.Section>
                                <HostVisibility />
                            </SectionCard.Section>
                            <SectionCard.Section>
                                <Stack gap="md">
                                    <TextInput
                                        key={form.key('remark')}
                                        label={t('base-host-form.remark')}
                                        {...form.getInputProps('remark')}
                                        leftSection={<TemplateInfoPopoverShared />}
                                        required={!removeRequiredFields}
                                    />

                                    <SegmentedControl
                                        data={[
                                            {
                                                label: (
                                                    <HostTypeLabel icon={<XrayLogo size={14} />}>
                                                        {t('qwdtt-host.type-xray')}
                                                    </HostTypeLabel>
                                                ),
                                                value: 'xray'
                                            },
                                            {
                                                label: (
                                                    <HostTypeLabel icon={<QwdttIcon size={14} />}>
                                                        {t('qwdtt-host.type-qwdtt')}
                                                    </HostTypeLabel>
                                                ),
                                                value: 'qwdtt'
                                            },
                                            {
                                                label: (
                                                    <HostTypeLabel icon={<AwgIcon size={14} />}>
                                                        {t('awg-host.type-awg')}
                                                    </HostTypeLabel>
                                                ),
                                                value: 'awg'
                                            },
                                            {
                                                label: (
                                                    <HostTypeLabel icon={<OlcrtcIcon size={14} />}>
                                                        {t('olcrtc-host.type-olcrtc')}
                                                    </HostTypeLabel>
                                                ),
                                                value: 'olcrtc'
                                            },
                                            {
                                                label: (
                                                    <HostTypeLabel icon={<AnytlsIcon size={14} />}>
                                                        {t('anytls-host.type-anytls')}
                                                    </HostTypeLabel>
                                                ),
                                                value: 'anytls'
                                            },
                                            {
                                                label: (
                                                    <HostTypeLabel icon={<NaiveIcon size={14} />}>
                                                        {t('naive-host.type-naive')}
                                                    </HostTypeLabel>
                                                ),
                                                value: 'naive'
                                            },
                                            {
                                                label: (
                                                    <HostTypeLabel icon={<MieruIcon size={14} />}>
                                                        {t('mieru-host.type-mieru')}
                                                    </HostTypeLabel>
                                                ),
                                                value: 'mieru'
                                            }
                                        ]}
                                        fullWidth
                                        onChange={switchHostType}
                                        orientation={isMobile ? 'vertical' : 'horizontal'}
                                        value={hostKind}
                                    />

                                    {isQwdtt && (
                                        <QwdttHostSection
                                            address={qwdttAddress}
                                            error={form.errors.nodes ?? null}
                                            nodes={nodes}
                                            onNodeChange={selectQwdttNode}
                                            port={qwdttPort}
                                            selectedNodeUuid={qwdttNode}
                                        />
                                    )}

                                    {isAwg && (
                                        <AwgHostSection
                                            address={qwdttAddress}
                                            error={form.errors.nodes ?? null}
                                            nodes={nodes}
                                            onNodeChange={selectQwdttNode}
                                            port={qwdttPort}
                                            selectedNodeUuid={qwdttNode}
                                        />
                                    )}

                                    {isAnytls && (
                                        <AnytlsHostSection
                                            address={qwdttAddress}
                                            error={form.errors.nodes ?? null}
                                            nodes={nodes}
                                            onNodeChange={selectQwdttNode}
                                            port={qwdttPort}
                                            selectedNodeUuid={qwdttNode}
                                        />
                                    )}

                                    {isNaive && (
                                        <NaiveHostSection
                                            address={qwdttAddress}
                                            error={form.errors.nodes ?? null}
                                            nodes={nodes}
                                            onNodeChange={selectQwdttNode}
                                            port={qwdttPort}
                                            selectedNodeUuid={qwdttNode}
                                        />
                                    )}

                                    {isMieru && (
                                        <MieruHostSection
                                            address={qwdttAddress}
                                            error={form.errors.nodes ?? null}
                                            nodes={nodes}
                                            onNodeChange={selectQwdttNode}
                                            port={qwdttPort}
                                            selectedNodeUuid={qwdttNode}
                                        />
                                    )}

                                    {isOlcrtc && (
                                        <OlcrtcHostSection
                                            error={form.errors.nodes ?? null}
                                            nodes={nodes}
                                            onNodeChange={selectQwdttNode}
                                            selectedNodeUuid={qwdttNode}
                                        />
                                    )}

                                    <Stack gap="xs" display={isSidecar ? 'none' : undefined}>
                                        <HostSelectInboundFeature
                                            activeConfigProfileInbound={
                                                form.getValues().inbound
                                                    ?.configProfileInboundUuid ?? undefined
                                            }
                                            activeConfigProfileUuid={
                                                form.getValues().inbound?.configProfileUuid ??
                                                undefined
                                            }
                                            configProfiles={configProfiles}
                                            error={
                                                form.errors['inbound.configProfileUuid'] ??
                                                form.errors['inbound.configProfileInboundUuid'] ??
                                                null
                                            }
                                            onSaveInbound={saveInbound}
                                        />
                                    </Stack>

                                    <Group
                                        display={isOlcrtc ? 'none' : undefined}
                                        gap="xs"
                                        grow
                                        justify="space-between"
                                        preventGrowOverflow={false}
                                        w="100%"
                                    >
                                        <TextInput
                                            key={form.key('address')}
                                            label={t('common.field.address')}
                                            leftSection={
                                                <PopoverWithInfoShared
                                                    text={
                                                        <>
                                                            {t(
                                                                'base-host-form.address-description-line-1'
                                                            )}
                                                            <br />
                                                            {t(
                                                                'base-host-form.address-description-line-2'
                                                            )}
                                                        </>
                                                    }
                                                />
                                            }
                                            {...form.getInputProps('address')}
                                            placeholder={
                                                isAwg
                                                    ? t('awg-host.address-placeholder')
                                                    : isAnytls
                                                      ? t('anytls-host.address-placeholder')
                                                      : isNaive
                                                        ? t('naive-host.address-placeholder')
                                                        : isMieru
                                                          ? t('mieru-host.address-placeholder')
                                                          : isQwdtt
                                                            ? t('qwdtt-host.address-placeholder')
                                                            : 'example.com'
                                            }
                                            required={!removeRequiredFields && !isSidecar}
                                            rightSection={patternHoverCard(true, true, true)}
                                            rightSectionPointerEvents="auto"
                                            w="65%"
                                        />

                                        <NumberInput
                                            key={form.key('port')}
                                            label={t('common.field.port')}
                                            {...form.getInputProps('port')}
                                            allowDecimal={false}
                                            allowNegative={false}
                                            clampBehavior="strict"
                                            decimalScale={0}
                                            hideControls
                                            leftSection={
                                                <PopoverWithInfoShared
                                                    text={
                                                        <>
                                                            {t(
                                                                'base-host-form.port-description-line-1'
                                                            )}
                                                            <br />
                                                            <br />
                                                            {t(
                                                                'base-host-form.port-description-line-2'
                                                            )}
                                                        </>
                                                    }
                                                />
                                            }
                                            max={65535}
                                            min={1}
                                            placeholder={
                                                isAwg
                                                    ? String(AWG_DEFAULT_PORT)
                                                    : isAnytls
                                                      ? String(ANYTLS_DEFAULT_PORT)
                                                      : isNaive
                                                        ? String(NAIVE_DEFAULT_PORT)
                                                        : isMieru
                                                          ? String(MIERU_DEFAULT_PORT)
                                                          : isQwdtt
                                                            ? '56000'
                                                            : '443'
                                            }
                                            required={!removeRequiredFields}
                                            w="30%"
                                        />
                                    </Group>
                                </Stack>
                            </SectionCard.Section>
                        </SectionCard.Root>

                        <HostOptionsSection />
                    </Stack>
                </HostOptionsProvider>
            </HostFormDataProvider>
            <DrawerFooter>
                <Group gap="xs" justify="space-between" w="100%">
                    <Group gap="xs">
                        <Button
                            color="teal"
                            disabled={!form.isDirty() || !form.isTouched()}
                            leftSection={<PiFloppyDiskDuotone size="16px" />}
                            loading={isSubmitting}
                            size="md"
                            type="submit"
                            variant="soft"
                        >
                            {t('common.action.save')}
                        </Button>
                    </Group>

                    {!!hostUuid && (
                        <Group gap="xs">
                            <CloneHostFeature hostUuid={hostUuid} />
                            <DeleteHostFeature hostUuid={hostUuid} />
                        </Group>
                    )}
                </Group>
            </DrawerFooter>
        </form>
    )
}
