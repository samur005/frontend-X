import {
    Alert,
    Button,
    Checkbox,
    Code,
    CopyButton,
    Divider,
    Group,
    Modal,
    NumberInput,
    Select,
    SimpleGrid,
    Stack,
    Switch,
    Text,
    Textarea,
    TextInput,
    Title
} from '@mantine/core'
import { GetNodesCommand } from '@remnawave/backend-contract'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TbAlertTriangle, TbCheck, TbCopy, TbDice5 } from 'react-icons/tb'

import {
    AWG_DEFAULT_PORT,
    AWG_DEFAULT_VERSION,
    AWG_VERSION_VALUES,
    awgFields,
    TAwgInstance,
    TAwgObfuscation,
    TAwgVersion
} from '@shared/api/awg-contract'
import { useGenerateAwgObfuscation, useUpsertAwgInstance } from '@shared/api/hooks'
import { isPrivateOrLocalPeerHost } from '@shared/api/hosts-contract'
import { useIsMobile } from '@shared/hooks'
import { AwgIcon } from '@shared/ui/logos'
import { emojiFlag } from '@shared/utils/misc/resolve-country-code'

import { versionLabel } from './awg.page.component'

interface IProps {
    defaultVersion: string
    instance: null | TAwgInstance
    node: GetNodesCommand.Response['response'][number]
    onClose: () => void
    onSaved: () => Promise<void>
}

const EMPTY_OBFUSCATION: TAwgObfuscation = {
    jc: 0,
    jmin: 0,
    jmax: 0,
    s1: 0,
    s2: 0,
    s3: 0,
    s4: 0,
    h1: '',
    h2: '',
    h3: '',
    h4: '',
    i1: '',
    i2: '',
    i3: '',
    i4: '',
    i5: '',
    headerProtectionKey: '',
    contentPaddingAddition: '',
    rekeyAfterTime: '',
    rekeyTimeout: '',
    rejectAfterTime: '',
    keepaliveTimeout: '',
    maxHandshakeAttempts: '',
    randomTrailers: false,
    disableCookies: false
}

function asVersion(value: string | undefined): TAwgVersion {
    return (AWG_VERSION_VALUES as readonly string[]).includes(value ?? '')
        ? (value as TAwgVersion)
        : AWG_DEFAULT_VERSION
}

/**
 * Editor for the one AWG server on a node. New servers get keys, a free
 * 10.8.N.0/24 and generated obfuscation on the backend; only overrides are sent.
 */
export function AwgInstanceModal(props: IProps) {
    const { defaultVersion, instance, node, onClose, onSaved } = props
    const { t } = useTranslation()
    const isMobile = useIsMobile()
    const { mutateAsync: upsertInstance, isPending: isSaving } = useUpsertAwgInstance()
    const { mutateAsync: generateObfuscation, isPending: isGenerating } =
        useGenerateAwgObfuscation()

    const isNew = !instance
    const [listenPort, setListenPort] = useState<number>(instance?.listenPort ?? AWG_DEFAULT_PORT)
    const [subnet, setSubnet] = useState(instance?.subnet ?? '')
    const [endpoint, setEndpoint] = useState(instance?.endpoint ?? '')
    const [mtu, setMtu] = useState<number | undefined>(instance?.mtu)
    const [dns, setDns] = useState(instance?.dns ?? '')
    const [keepalive, setKeepalive] = useState<number | undefined>(instance?.keepalive)
    const [allowedIps, setAllowedIps] = useState(instance?.allowedIps ?? '')
    const [version, setVersion] = useState<TAwgVersion>(
        asVersion(instance?.version ?? defaultVersion)
    )
    const [obfuscation, setObfuscation] = useState<TAwgObfuscation>(
        instance?.obfuscation ?? EMPTY_OBFUSCATION
    )
    const [obfuscationTouched, setObfuscationTouched] = useState(false)
    const [regenerateKeys, setRegenerateKeys] = useState(false)

    const fields = awgFields(version)
    const endpointIsPrivate = !!endpoint.trim() && isPrivateOrLocalPeerHost(endpoint)
    const nodeIsPrivate = isPrivateOrLocalPeerHost(node.address)

    const setObf = <K extends keyof TAwgObfuscation>(key: K, value: TAwgObfuscation[K]) => {
        setObfuscation((current) => ({ ...current, [key]: value }))
        setObfuscationTouched(true)
    }

    const generate = async (forVersion: TAwgVersion) => {
        const next = await generateObfuscation({ variables: { version: forVersion } })
        if (next) {
            setObfuscation(next)
            setObfuscationTouched(true)
        }
    }

    const changeVersion = (value: null | string) => {
        if (!value) return
        const next = asVersion(value)
        setVersion(next)
        // Parameter sets differ between versions: start from a fresh valid set.
        void generate(next)
    }

    const handleSave = async () => {
        await upsertInstance({
            variables: {
                nodeUuid: node.uuid,
                listenPort,
                subnet: subnet.trim() || undefined,
                endpoint: endpoint.trim(),
                mtu,
                dns: dns.trim() || undefined,
                keepalive,
                allowedIps: allowedIps.trim() || undefined,
                version,
                obfuscation: obfuscationTouched ? obfuscation : undefined,
                regenerateObfuscation: isNew && !obfuscationTouched ? true : undefined,
                regenerateKeys: regenerateKeys || undefined,
                syncNodes: true
            }
        })
        await onSaved()
    }

    const num = (key: 'jc' | 'jmax' | 'jmin' | 's1' | 's2' | 's3' | 's4', label: string) => (
        <NumberInput
            allowDecimal={false}
            allowNegative={false}
            label={label}
            onChange={(value) => setObf(key, Number(value) || 0)}
            value={obfuscation[key]}
        />
    )
    const text = (key: keyof TAwgObfuscation, label: string, placeholder?: string) => (
        <TextInput
            label={label}
            onChange={(event) => setObf(key, event.currentTarget.value as never)}
            placeholder={placeholder}
            value={String(obfuscation[key] ?? '')}
        />
    )

    return (
        <Modal
            centered
            fullScreen={isMobile}
            onClose={onClose}
            opened
            size="xl"
            title={
                <Group gap="xs">
                    <AwgIcon size={20} />
                    <Title order={4}>
                        {isNew
                            ? t('awg.page.component.add-server')
                            : t('awg.page.component.edit-server')}
                        {' · '}
                        {emojiFlag(node.countryCode)} {node.name}
                    </Title>
                </Group>
            }
        >
            <Stack gap="sm">
                {isNew && (
                    <Text c="dimmed" size="sm">
                        {t('awg.page.component.new-server-hint')}
                    </Text>
                )}

                <SimpleGrid cols={{ base: 1, sm: 3 }}>
                    <NumberInput
                        allowDecimal={false}
                        description={t('awg.page.component.listen-port-description')}
                        label={t('awg.page.component.listen-port')}
                        max={65535}
                        min={1}
                        onChange={(value) => setListenPort(Number(value) || AWG_DEFAULT_PORT)}
                        value={listenPort}
                    />
                    <TextInput
                        description={t('awg.page.component.subnet-description')}
                        label={t('awg.page.component.subnet')}
                        onChange={(event) => setSubnet(event.currentTarget.value)}
                        placeholder="10.8.1.0/24"
                        value={subnet}
                    />
                    <Select
                        allowDeselect={false}
                        data={AWG_VERSION_VALUES.map((value) => ({
                            value,
                            label: versionLabel(value, t('awg.page.component.version-needs-client'))
                        }))}
                        description={t('awg.page.component.version-description')}
                        label={t('awg.page.component.version')}
                        onChange={changeVersion}
                        value={version}
                    />
                </SimpleGrid>

                <TextInput
                    description={t('awg.page.component.endpoint-description')}
                    error={endpointIsPrivate ? t('awg-host.warning-private-address') : undefined}
                    label={t('awg.page.component.endpoint')}
                    onChange={(event) => setEndpoint(event.currentTarget.value)}
                    placeholder={nodeIsPrivate ? 'vpn.example.com' : node.address}
                    value={endpoint}
                />
                {nodeIsPrivate && !endpoint.trim() && (
                    <Alert color="orange" icon={<TbAlertTriangle size={18} />} variant="light">
                        <Text size="sm">{t('awg.page.component.private-node-hint')}</Text>
                    </Alert>
                )}

                <SimpleGrid cols={{ base: 1, sm: 4 }}>
                    <TextInput
                        label={t('awg.page.component.dns')}
                        onChange={(event) => setDns(event.currentTarget.value)}
                        placeholder={t('awg.page.component.inherit')}
                        value={dns}
                    />
                    <TextInput
                        label={t('awg.page.component.allowed-ips')}
                        onChange={(event) => setAllowedIps(event.currentTarget.value)}
                        placeholder={t('awg.page.component.inherit')}
                        value={allowedIps}
                    />
                    <NumberInput
                        allowDecimal={false}
                        label={t('awg.page.component.keepalive')}
                        max={3600}
                        min={0}
                        onChange={(value) =>
                            setKeepalive(value === '' ? undefined : Number(value) || 0)
                        }
                        placeholder={t('awg.page.component.inherit')}
                        value={keepalive ?? ''}
                    />
                    <NumberInput
                        allowDecimal={false}
                        description={
                            instance
                                ? t('awg.page.component.effective-mtu', {
                                      mtu: instance.effectiveMtu
                                  })
                                : undefined
                        }
                        label={t('awg.page.component.mtu')}
                        max={1500}
                        min={0}
                        onChange={(value) => setMtu(value === '' ? undefined : Number(value) || 0)}
                        placeholder={t('awg.page.component.inherit')}
                        value={mtu ?? ''}
                    />
                </SimpleGrid>

                <Divider
                    label={
                        <Group gap="xs">
                            <Text fw={600} size="sm">
                                {t('awg.page.component.obfuscation')}
                            </Text>
                        </Group>
                    }
                    labelPosition="left"
                />
                <Group justify="space-between">
                    <Text c="dimmed" size="xs">
                        {isNew && !obfuscationTouched
                            ? t('awg.page.component.obfuscation-auto')
                            : t('awg.page.component.obfuscation-description')}
                    </Text>
                    <Button
                        leftSection={<TbDice5 size={16} />}
                        loading={isGenerating}
                        onClick={() => void generate(version)}
                        size="xs"
                        variant="light"
                    >
                        {t('awg.page.component.generate-obfuscation')}
                    </Button>
                </Group>

                <SimpleGrid cols={{ base: 2, sm: fields.s34 ? 7 : 5 }}>
                    {num('jc', 'Jc')}
                    {num('jmin', 'Jmin')}
                    {num('jmax', 'Jmax')}
                    {num('s1', 'S1')}
                    {num('s2', 'S2')}
                    {fields.s34 && num('s3', 'S3')}
                    {fields.s34 && num('s4', 'S4')}
                </SimpleGrid>
                <SimpleGrid cols={{ base: 2, sm: 4 }}>
                    {text('h1', 'H1', fields.hRange ? '100000-200000' : undefined)}
                    {text('h2', 'H2')}
                    {text('h3', 'H3')}
                    {text('h4', 'H4')}
                </SimpleGrid>
                {fields.cps && (
                    <Stack gap="xs">
                        {(['i1', 'i2', 'i3', 'i4', 'i5'] as const).map((key) => (
                            <Textarea
                                autosize
                                key={key}
                                label={key.toUpperCase()}
                                maxRows={3}
                                minRows={1}
                                onChange={(event) => setObf(key, event.currentTarget.value)}
                                placeholder={key === 'i1' ? '<b 0x...><r 16>' : undefined}
                                styles={{ input: { fontFamily: 'monospace', fontSize: 12 } }}
                                value={obfuscation[key]}
                            />
                        ))}
                    </Stack>
                )}
                {fields.protection && (
                    <SimpleGrid cols={{ base: 1, sm: 3 }}>
                        {text('headerProtectionKey', t('awg.page.component.header-protection-key'))}
                        {text('contentPaddingAddition', t('awg.page.component.content-padding'))}
                        {text('rekeyAfterTime', t('awg.page.component.rekey-after-time'))}
                        {text('rekeyTimeout', t('awg.page.component.rekey-timeout'))}
                        {text('rejectAfterTime', t('awg.page.component.reject-after-time'))}
                        {text('keepaliveTimeout', t('awg.page.component.keepalive-timeout'))}
                        {text(
                            'maxHandshakeAttempts',
                            t('awg.page.component.max-handshake-attempts')
                        )}
                    </SimpleGrid>
                )}
                {fields.trailersCookie && (
                    <Group>
                        <Switch
                            checked={obfuscation.randomTrailers}
                            label={t('awg.page.component.random-trailers')}
                            onChange={(event) =>
                                setObf('randomTrailers', event.currentTarget.checked)
                            }
                        />
                        <Switch
                            checked={obfuscation.disableCookies}
                            label={t('awg.page.component.disable-cookies')}
                            onChange={(event) =>
                                setObf('disableCookies', event.currentTarget.checked)
                            }
                        />
                    </Group>
                )}

                {instance && (
                    <>
                        <Divider />
                        <Group gap="xs" wrap={isMobile ? 'wrap' : 'nowrap'}>
                            <Text size="sm">{t('awg.page.component.public-key')}</Text>
                            <Code style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                                {instance.publicKey}
                            </Code>
                            <CopyButton value={instance.publicKey}>
                                {({ copied, copy }) => (
                                    <Button
                                        leftSection={
                                            copied ? <TbCheck size={14} /> : <TbCopy size={14} />
                                        }
                                        onClick={copy}
                                        size="compact-xs"
                                        variant="subtle"
                                    >
                                        {t('awg.page.component.copy')}
                                    </Button>
                                )}
                            </CopyButton>
                        </Group>
                        <Checkbox
                            checked={regenerateKeys}
                            description={t('awg.page.component.regenerate-keys-description')}
                            label={t('awg.page.component.regenerate-keys')}
                            onChange={(event) => setRegenerateKeys(event.currentTarget.checked)}
                        />
                    </>
                )}

                <Group justify="flex-end">
                    <Button onClick={onClose} variant="subtle">
                        {t('common.action.cancel')}
                    </Button>
                    <Button color="teal" loading={isSaving} onClick={() => void handleSave()}>
                        {t('awg.page.component.save-and-sync')}
                    </Button>
                </Group>
            </Stack>
        </Modal>
    )
}
