import {
    Alert,
    Button,
    Group,
    Modal,
    NumberInput,
    Select,
    SimpleGrid,
    Stack,
    Switch,
    Text,
    TextInput,
    Title
} from '@mantine/core'
import { GetNodesCommand } from '@remnawave/backend-contract'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
    NAIVE_CERT_SOURCE_VALUES,
    NAIVE_LEGACY_LINK_VALUES,
    NAIVE_LINK_SELECT_VALUES,
    NAIVE_NETWORK_VALUES,
    NAIVE_QUIC_CC_VALUES,
    isNaiveLinkSelect,
    naiveLinkSelectConflicts,
    naivePortError,
    TNaiveCertSource,
    TNaiveInstance,
    TNaiveLegacyLink,
    TNaiveLinkSelect,
    TNaiveView
} from '@shared/api/naive-contract'
import { useUpsertNaiveInstance } from '@shared/api/hooks'
import { useIsMobile } from '@shared/hooks'
import { AnytlsIcon } from '@shared/ui/logos'
import { emojiFlag } from '@shared/utils/misc/resolve-country-code'

interface IProps {
    defaults: TNaiveView['config']
    instance: null | TNaiveInstance
    node: GetNodesCommand.Response['response'][number]
    onClose: () => void
    onSaved: () => Promise<void>
}

export function NaiveInstanceModal(props: IProps) {
    const { defaults, instance, node, onClose, onSaved } = props
    const { t } = useTranslation()
    const isMobile = useIsMobile()
    const { mutateAsync: upsertInstance, isPending: isSaving } = useUpsertNaiveInstance()

    const isNew = !instance
    const [listenPort, setListenPort] = useState<number>(
        instance?.listenPort ?? defaults.defaultListenPort
    )
    const [network, setNetwork] = useState(instance?.network || defaults.defaultNetwork || 'both')
    const [quicCc, setQuicCc] = useState(
        instance?.quicCongestionControl || defaults.defaultQuicCongestionControl || ''
    )
    const [endpoint, setEndpoint] = useState(instance?.endpoint ?? '')
    const [sni, setSni] = useState(instance?.sni ?? '')
    const [insecure, setInsecure] = useState(instance?.insecure ?? false)
    const [certSource, setCertSource] = useState<TNaiveCertSource>(
        instance?.certSource ?? 'auto'
    )
    // '' = inherit the global naive settings.
    const [linkSelect, setLinkSelect] = useState<'' | TNaiveLinkSelect>(
        isNaiveLinkSelect(instance?.linkSelect) ? instance.linkSelect : ''
    )
    const [includeLegacyLink, setIncludeLegacyLink] = useState<TNaiveLegacyLink>(
        instance?.includeLegacyLink === 'on' || instance?.includeLegacyLink === 'off'
            ? instance.includeLegacyLink
            : ''
    )

    const effectiveLinkSelect = linkSelect || defaults.defaultLinkSelect || 'all'
    const effectiveNetwork = network || defaults.defaultNetwork || 'both'
    const effectiveLegacy =
        includeLegacyLink === ''
            ? (defaults.defaultIncludeLegacyLink ?? true)
            : includeLegacyLink === 'on'
    const linkConflict = naiveLinkSelectConflicts(effectiveLinkSelect, effectiveNetwork)

    const portError = naivePortError(listenPort)

    const handleSave = async () => {
        await upsertInstance({
            variables: {
                nodeUuid: node.uuid,
                listenPort,
                network,
                quicCongestionControl: quicCc,
                endpoint: endpoint.trim(),
                sni: sni.trim(),
                insecure,
                certSource,
                linkSelect,
                includeLegacyLink,
                syncNode: true
            }
        })
        await onSaved()
    }

    return (
        <Modal
            centered
            fullScreen={isMobile}
            onClose={onClose}
            opened
            size="lg"
            title={
                <Group gap="xs">
                    <AnytlsIcon size={20} />
                    <Title order={4}>
                        {isNew ? t('naive.page.component.add-server') : t('naive.page.component.edit-server')}
                        {' · '}
                        {emojiFlag(node.countryCode)} {node.name}
                    </Title>
                </Group>
            }
        >
            <Stack gap="sm">
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                    <NumberInput
                        allowDecimal={false}
                        error={portError ? t(`naive.page.component.port-error-${portError}`) : null}
                        label={t('naive.page.component.listen-port')}
                        max={65535}
                        min={1}
                        onChange={(value) => setListenPort(Number(value) || 0)}
                        value={listenPort}
                    />
                    <Select
                        data={NAIVE_NETWORK_VALUES.map((value) => ({
                            value,
                            label: value === 'both' ? 'TCP + UDP' : value.toUpperCase()
                        }))}
                        label={t('naive.page.component.default-network')}
                        onChange={(value) => setNetwork(value ?? 'both')}
                        value={network}
                    />
                </SimpleGrid>
                <Select
                    data={NAIVE_QUIC_CC_VALUES.map((value) => ({
                        value,
                        label: value || '(default)'
                    }))}
                    label={t('naive.page.component.quic-cc')}
                    onChange={(value) => setQuicCc(value ?? '')}
                    value={quicCc}
                />
                <TextInput
                    label={t('naive.page.component.endpoint')}
                    onChange={(event) => setEndpoint(event.currentTarget.value)}
                    placeholder={node.address}
                    value={endpoint}
                />
                <TextInput
                    label={t('naive.page.component.sni')}
                    onChange={(event) => setSni(event.currentTarget.value)}
                    placeholder={
                        certSource === 'auto' && !defaults.defaultSni
                            ? instance?.autoCertDomain
                                ? t('naive.page.component.auto-sni-found', {
                                      domain: instance.autoCertDomain
                                  })
                                : t('naive.page.component.auto-sni-pending')
                            : defaults.defaultSni || t('naive.page.component.inherit')
                    }
                    value={sni}
                />
                <Select
                    allowDeselect={false}
                    data={NAIVE_CERT_SOURCE_VALUES.map((value) => ({
                        value,
                        label: value
                    }))}
                    label={t('naive.page.component.cert-source')}
                    onChange={(value) => value && setCertSource(value as TNaiveCertSource)}
                    value={certSource}
                />
                {certSource === 'auto' && (
                    <Alert color="blue" variant="light">
                        <Text size="sm">{t('naive.page.component.auto-cert-hint')}</Text>
                    </Alert>
                )}
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                    <Select
                        allowDeselect={false}
                        data={[
                            {
                                value: '',
                                label: t('naive.page.component.inherit-value', {
                                    value: t(
                                        linkSelectLabelKey(defaults.defaultLinkSelect || 'all')
                                    )
                                })
                            },
                            ...NAIVE_LINK_SELECT_VALUES.map((value) => ({
                                value,
                                label: t(LINK_SELECT_LABEL_KEYS[value])
                            }))
                        ]}
                        description={t('naive.page.component.link-select-hint')}
                        label={t('naive.page.component.link-select')}
                        onChange={(value) => setLinkSelect(isNaiveLinkSelect(value) ? value : '')}
                        value={linkSelect}
                    />
                    <Select
                        allowDeselect={false}
                        data={NAIVE_LEGACY_LINK_VALUES.map((value) => ({
                            value,
                            label:
                                value === ''
                                    ? t('naive.page.component.inherit-value', {
                                          value: t(
                                              (defaults.defaultIncludeLegacyLink ?? true)
                                                  ? LEGACY_LABEL_KEYS.on
                                                  : LEGACY_LABEL_KEYS.off
                                          )
                                      })
                                    : t(legacyLabelKey(value))
                        }))}
                        label={t('naive.page.component.legacy-link')}
                        onChange={(value) =>
                            setIncludeLegacyLink(value === 'on' || value === 'off' ? value : '')
                        }
                        value={includeLegacyLink}
                    />
                </SimpleGrid>
                {linkConflict && (
                    <Alert color="yellow" variant="light">
                        <Text size="sm">
                            {t(
                                effectiveLinkSelect === 'h3'
                                    ? 'naive.page.component.link-conflict-h3'
                                    : 'naive.page.component.link-conflict-h2',
                                {
                                    legacy: effectiveLegacy
                                        ? t('naive.page.component.legacy-link-kept')
                                        : t('naive.page.component.legacy-link-off')
                                }
                            )}
                        </Text>
                    </Alert>
                )}
                <Switch
                    checked={insecure}
                    label={t('naive.page.component.default-insecure')}
                    onChange={(event) => setInsecure(event.currentTarget.checked)}
                />
                <Group justify="flex-end">
                    <Button onClick={onClose} variant="subtle">
                        {t('common.action.cancel')}
                    </Button>
                    <Button
                        color="teal"
                        disabled={!!portError}
                        loading={isSaving}
                        onClick={() => void handleSave()}
                    >
                        {t('naive.page.component.save-and-sync')}
                    </Button>
                </Group>
            </Stack>
        </Modal>
    )
}

const LINK_SELECT_LABEL_KEYS = {
    all: 'naive.page.component.link-select-all',
    h2: 'naive.page.component.link-select-h2',
    h3: 'naive.page.component.link-select-h3'
} as const

const LEGACY_LABEL_KEYS = {
    on: 'naive.page.component.legacy-on',
    off: 'naive.page.component.legacy-off'
} as const

function linkSelectLabelKey(value: string) {
    return isNaiveLinkSelect(value) ? LINK_SELECT_LABEL_KEYS[value] : LINK_SELECT_LABEL_KEYS.all
}

function legacyLabelKey(value: string) {
    return value === 'off' ? LEGACY_LABEL_KEYS.off : LEGACY_LABEL_KEYS.on
}
