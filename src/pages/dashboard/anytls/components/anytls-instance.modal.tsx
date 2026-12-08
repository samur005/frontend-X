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
    Textarea,
    TextInput,
    Title
} from '@mantine/core'
import { GetNodesCommand } from '@remnawave/backend-contract'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TbAlertTriangle } from 'react-icons/tb'

import {
    ANYTLS_CERT_SOURCE_VALUES,
    ANYTLS_DEFAULT_ALPN,
    anytlsPortError,
    TAnytlsCertSource,
    TAnytlsInstance,
    TAnytlsView
} from '@shared/api/anytls-contract'
import { useUpsertAnytlsInstance } from '@shared/api/hooks'
import { isPrivateOrLocalPeerHost } from '@shared/api/hosts-contract'
import { useIsMobile } from '@shared/hooks'
import { AnytlsIcon } from '@shared/ui/logos'
import { emojiFlag } from '@shared/utils/misc/resolve-country-code'

interface IProps {
    defaults: TAnytlsView['config']
    instance: null | TAnytlsInstance
    node: GetNodesCommand.Response['response'][number]
    onClose: () => void
    onSaved: () => Promise<void>
}

/**
 * Editor for the one AnyTLS inbound on a node (served by the node's sing-box
 * sidecar). Empty fields inherit the global defaults on the backend.
 */
export function AnytlsInstanceModal(props: IProps) {
    const { defaults, instance, node, onClose, onSaved } = props
    const { t } = useTranslation()
    const isMobile = useIsMobile()
    const { mutateAsync: upsertInstance, isPending: isSaving } = useUpsertAnytlsInstance()

    const isNew = !instance
    const [listenPort, setListenPort] = useState<number>(
        instance?.listenPort ?? defaults.defaultListenPort
    )
    const [listen, setListen] = useState(instance?.listen ?? '')
    const [endpoint, setEndpoint] = useState(instance?.endpoint ?? '')
    const [sni, setSni] = useState(instance?.sni ?? '')
    const [alpn, setAlpn] = useState(instance?.alpn ?? '')
    const [insecure, setInsecure] = useState(instance?.insecure ?? false)
    const [certSource, setCertSource] = useState<TAnytlsCertSource>(
        instance?.certSource ?? (defaults.hasDefaultCertificate ? 'pem' : 'self-signed')
    )
    const [certificatePem, setCertificatePem] = useState('')
    const [keyPem, setKeyPem] = useState('')
    const [certificatePath, setCertificatePath] = useState(instance?.certificatePath ?? '')
    const [keyPath, setKeyPath] = useState(instance?.keyPath ?? '')
    const [paddingScheme, setPaddingScheme] = useState(instance?.paddingScheme ?? '')

    const portError = anytlsPortError(listenPort)
    const endpointIsPrivate = !!endpoint.trim() && isPrivateOrLocalPeerHost(endpoint)
    const nodeIsPrivate = isPrivateOrLocalPeerHost(node.address)

    // PEM: new PEMs, an already stored instance PEM, or the global default.
    const pemTyped = !!certificatePem.trim() && !!keyPem.trim()
    const pemHalf = !!certificatePem.trim() !== !!keyPem.trim()
    const pemAvailable =
        pemTyped ||
        (instance?.certSource === 'pem' && instance.hasCertificate) ||
        defaults.hasDefaultCertificate
    const certError =
        certSource === 'pem'
            ? pemHalf
                ? t('anytls.page.component.pem-incomplete')
                : !pemAvailable
                  ? t('anytls.page.component.pem-required')
                  : null
            : certSource === 'files' && (!certificatePath.trim() || !keyPath.trim())
              ? t('anytls.page.component.paths-required')
              : null

    const handleSave = async () => {
        await upsertInstance({
            variables: {
                nodeUuid: node.uuid,
                listenPort,
                listen: listen.trim() || undefined,
                endpoint: endpoint.trim(),
                sni: sni.trim(),
                alpn: alpn.trim(),
                insecure,
                certSource,
                ...(certSource === 'pem' && pemTyped ? { certificatePem, keyPem } : {}),
                ...(certSource === 'files'
                    ? { certificatePath: certificatePath.trim(), keyPath: keyPath.trim() }
                    : {}),
                paddingScheme,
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
            size="xl"
            title={
                <Group gap="xs">
                    <AnytlsIcon size={20} />
                    <Title order={4}>
                        {isNew
                            ? t('anytls.page.component.add-server')
                            : t('anytls.page.component.edit-server')}
                        {' · '}
                        {emojiFlag(node.countryCode)} {node.name}
                    </Title>
                </Group>
            }
        >
            <Stack gap="sm">
                {isNew && (
                    <Text c="dimmed" size="sm">
                        {t('anytls.page.component.new-server-hint')}
                    </Text>
                )}

                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                    <NumberInput
                        allowDecimal={false}
                        description={t('anytls.page.component.listen-port-description')}
                        error={
                            portError ? t(`anytls.page.component.port-error-${portError}`) : null
                        }
                        label={t('anytls.page.component.listen-port')}
                        max={65535}
                        min={1}
                        onChange={(value) => setListenPort(Number(value) || 0)}
                        value={listenPort}
                    />
                    <TextInput
                        description={t('anytls.page.component.listen-description')}
                        label={t('anytls.page.component.listen')}
                        onChange={(event) => setListen(event.currentTarget.value)}
                        placeholder="0.0.0.0"
                        value={listen}
                    />
                </SimpleGrid>

                <TextInput
                    description={t('anytls.page.component.endpoint-description')}
                    error={endpointIsPrivate ? t('anytls-host.warning-private-address') : undefined}
                    label={t('anytls.page.component.endpoint')}
                    onChange={(event) => setEndpoint(event.currentTarget.value)}
                    placeholder={nodeIsPrivate ? 'proxy.example.com' : node.address}
                    value={endpoint}
                />
                {nodeIsPrivate && !endpoint.trim() && (
                    <Alert color="orange" icon={<TbAlertTriangle size={18} />} variant="light">
                        <Text size="sm">{t('anytls.page.component.private-node-hint')}</Text>
                    </Alert>
                )}

                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                    <TextInput
                        description={t('anytls.page.component.sni-description')}
                        label={t('anytls.page.component.sni')}
                        onChange={(event) => setSni(event.currentTarget.value)}
                        placeholder={
                            certSource === 'auto' && !defaults.defaultSni
                                ? instance?.autoCertDomain
                                    ? t('anytls.page.component.auto-sni-found', {
                                          domain: instance.autoCertDomain
                                      })
                                    : t('anytls.page.component.auto-sni-pending')
                                : defaults.defaultSni || t('anytls.page.component.inherit')
                        }
                        value={sni}
                    />
                    <TextInput
                        label={t('anytls.page.component.alpn')}
                        onChange={(event) => setAlpn(event.currentTarget.value)}
                        placeholder={defaults.defaultAlpn || ANYTLS_DEFAULT_ALPN}
                        value={alpn}
                    />
                </SimpleGrid>

                <Select
                    allowDeselect={false}
                    data={ANYTLS_CERT_SOURCE_VALUES.map((value) => ({
                        value,
                        label: t(`anytls.page.component.cert-${value}`)
                    }))}
                    description={t('anytls.page.component.cert-source-description')}
                    error={certError}
                    label={t('anytls.page.component.cert-source')}
                    onChange={(value) => value && setCertSource(value as TAnytlsCertSource)}
                    value={certSource}
                />

                {certSource === 'pem' && (
                    <>
                        {!pemTyped && pemAvailable && (
                            <Text c="dimmed" size="xs">
                                {instance?.certSource === 'pem' && instance.hasCertificate
                                    ? t('anytls.page.component.pem-keep-current')
                                    : t('anytls.page.component.pem-use-default')}
                            </Text>
                        )}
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
                                label={t('anytls.page.component.key-pem')}
                                maxRows={6}
                                minRows={2}
                                onChange={(event) => setKeyPem(event.currentTarget.value)}
                                placeholder="-----BEGIN PRIVATE KEY-----"
                                styles={{ input: { fontFamily: 'monospace' } }}
                                value={keyPem}
                            />
                        </SimpleGrid>
                    </>
                )}

                {certSource === 'files' && (
                    <SimpleGrid cols={{ base: 1, sm: 2 }}>
                        <TextInput
                            label={t('anytls.page.component.certificate-path')}
                            onChange={(event) => setCertificatePath(event.currentTarget.value)}
                            placeholder="/etc/ssl/anytls/fullchain.pem"
                            value={certificatePath}
                        />
                        <TextInput
                            label={t('anytls.page.component.key-path')}
                            onChange={(event) => setKeyPath(event.currentTarget.value)}
                            placeholder="/etc/ssl/anytls/privkey.pem"
                            value={keyPath}
                        />
                    </SimpleGrid>
                )}

                {certSource === 'self-signed' && (
                    <Alert color="blue" variant="light">
                        <Text size="sm">{t('anytls.page.component.self-signed-hint')}</Text>
                    </Alert>
                )}

                {certSource === 'auto' && (
                    <Alert color="blue" variant="light">
                        <Text size="sm">{t('anytls.page.component.auto-cert-hint')}</Text>
                    </Alert>
                )}

                <Switch
                    checked={insecure}
                    description={t('anytls.page.component.insecure-description')}
                    label={t('anytls.page.component.insecure')}
                    onChange={(event) => setInsecure(event.currentTarget.checked)}
                />

                <Textarea
                    autosize
                    description={t('anytls.page.component.padding-override-description')}
                    label={t('anytls.page.component.padding-scheme')}
                    maxRows={10}
                    minRows={2}
                    onChange={(event) => setPaddingScheme(event.currentTarget.value)}
                    placeholder={t('anytls.page.component.inherit')}
                    styles={{ input: { fontFamily: 'monospace' } }}
                    value={paddingScheme}
                />

                <Group justify="flex-end">
                    <Button onClick={onClose} variant="subtle">
                        {t('common.action.cancel')}
                    </Button>
                    <Button
                        color="teal"
                        disabled={!!portError || !!certError}
                        loading={isSaving}
                        onClick={() => void handleSave()}
                    >
                        {t('anytls.page.component.save-and-sync')}
                    </Button>
                </Group>
            </Stack>
        </Modal>
    )
}
