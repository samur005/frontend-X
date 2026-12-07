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
import { TbAlertTriangle, TbDice } from 'react-icons/tb'

import { useUpsertMieruInstance } from '@shared/api/hooks'
import { isPrivateOrLocalPeerHost } from '@shared/api/hosts-contract'
import {
    MIERU_TRANSPORT_VALUES,
    mieruPortError,
    TMieruInstance,
    TMieruTransport,
    TMieruView
} from '@shared/api/mieru-contract'
import { useIsMobile } from '@shared/hooks'
import { MieruIcon } from '@shared/ui/logos'
import { emojiFlag } from '@shared/utils/misc/resolve-country-code'

interface IProps {
    defaults: TMieruView['config']
    instance: null | TMieruInstance
    node: GetNodesCommand.Response['response'][number]
    onClose: () => void
    onSaved: () => Promise<void>
}

const INT32_MIN = -2147483648
const INT32_MAX = 2147483647

function randomSeed(): number {
    const buffer = new Int32Array(1)
    crypto.getRandomValues(buffer)
    return buffer[0]
}

/**
 * Editor for the one mieru listener on a node (served by the node's official
 * mita sidecar). Empty fields inherit the global defaults on the backend.
 */
export function MieruInstanceModal(props: IProps) {
    const { defaults, instance, node, onClose, onSaved } = props
    const { t } = useTranslation()
    const isMobile = useIsMobile()
    const { mutateAsync: upsertInstance, isPending: isSaving } = useUpsertMieruInstance()

    const isNew = !instance
    const [listenPort, setListenPort] = useState<number>(
        instance?.listenPort ?? defaults.defaultListenPort
    )
    const [listen, setListen] = useState(instance?.listen ?? '')
    const [endpoint, setEndpoint] = useState(instance?.endpoint ?? '')
    const [transport, setTransport] = useState<TMieruTransport>(
        instance?.transport ?? defaults.defaultTransport
    )
    const [usePattern, setUsePattern] = useState(
        instance ? instance.trafficPatternSeed !== null : false
    )
    const [seed, setSeed] = useState<number | string>(instance?.trafficPatternSeed ?? randomSeed())
    const [unlockAll, setUnlockAll] = useState(instance?.trafficPatternUnlockAll ?? false)

    const portError = mieruPortError(listenPort)
    const endpointIsPrivate = !!endpoint.trim() && isPrivateOrLocalPeerHost(endpoint)
    const nodeIsPrivate = isPrivateOrLocalPeerHost(node.address)
    const seedValue = Number(seed)
    const seedError =
        usePattern &&
        (seed === '' ||
            !Number.isInteger(seedValue) ||
            seedValue < INT32_MIN ||
            seedValue > INT32_MAX)

    const handleSave = async () => {
        await upsertInstance({
            variables: {
                nodeUuid: node.uuid,
                listenPort,
                listen: listen.trim() || undefined,
                endpoint: endpoint.trim(),
                transport,
                trafficPatternSeed: usePattern ? seedValue : null,
                trafficPatternUnlockAll: usePattern ? unlockAll : false,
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
                    <MieruIcon size={20} />
                    <Title order={4}>
                        {isNew
                            ? t('mieru.page.component.add-server')
                            : t('mieru.page.component.edit-server')}
                        {' · '}
                        {emojiFlag(node.countryCode)} {node.name}
                    </Title>
                </Group>
            }
        >
            <Stack gap="sm">
                {isNew && (
                    <Text c="dimmed" size="sm">
                        {t('mieru.page.component.new-server-hint')}
                    </Text>
                )}

                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                    <NumberInput
                        allowDecimal={false}
                        description={t('mieru.page.component.listen-port-description')}
                        error={portError ? t(`mieru.page.component.port-error-${portError}`) : null}
                        label={t('mieru.page.component.listen-port')}
                        max={65535}
                        min={1}
                        onChange={(value) => setListenPort(Number(value) || 0)}
                        value={listenPort}
                    />
                    <Select
                        allowDeselect={false}
                        data={MIERU_TRANSPORT_VALUES.map((value) => ({ value, label: value }))}
                        description={t('mieru.page.component.transport-description')}
                        label={t('mieru.page.component.transport')}
                        onChange={(value) => value && setTransport(value as TMieruTransport)}
                        value={transport}
                    />
                </SimpleGrid>

                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                    <TextInput
                        description={t('mieru.page.component.listen-description')}
                        label={t('mieru.page.component.listen')}
                        onChange={(event) => setListen(event.currentTarget.value)}
                        placeholder="0.0.0.0"
                        value={listen}
                    />
                    <TextInput
                        description={t('mieru.page.component.endpoint-description')}
                        error={
                            endpointIsPrivate ? t('mieru-host.warning-private-address') : undefined
                        }
                        label={t('mieru.page.component.endpoint')}
                        onChange={(event) => setEndpoint(event.currentTarget.value)}
                        placeholder={nodeIsPrivate ? 'proxy.example.com' : node.address}
                        value={endpoint}
                    />
                </SimpleGrid>
                {nodeIsPrivate && !endpoint.trim() && (
                    <Alert color="orange" icon={<TbAlertTriangle size={18} />} variant="light">
                        <Text size="sm">{t('mieru.page.component.private-node-hint')}</Text>
                    </Alert>
                )}

                <Switch
                    checked={usePattern}
                    description={t('mieru.page.component.traffic-pattern-description')}
                    label={t('mieru.page.component.traffic-pattern')}
                    onChange={(event) => setUsePattern(event.currentTarget.checked)}
                />
                {usePattern && (
                    <SimpleGrid cols={{ base: 1, sm: 2 }}>
                        <Group align="flex-end" gap="xs" wrap="nowrap">
                            <NumberInput
                                allowDecimal={false}
                                error={seedError ? t('mieru.page.component.seed-error') : null}
                                label={t('mieru.page.component.seed')}
                                max={INT32_MAX}
                                min={INT32_MIN}
                                onChange={setSeed}
                                style={{ flex: 1 }}
                                value={seed}
                            />
                            <Button
                                aria-label={t('mieru.page.component.seed-random')}
                                leftSection={<TbDice size={14} />}
                                onClick={() => setSeed(randomSeed())}
                                variant="light"
                            >
                                {t('mieru.page.component.seed-random')}
                            </Button>
                        </Group>
                        <Switch
                            checked={unlockAll}
                            description={t('mieru.page.component.unlock-all-description')}
                            label={t('mieru.page.component.unlock-all')}
                            mt={{ base: 0, sm: 'lg' }}
                            onChange={(event) => setUnlockAll(event.currentTarget.checked)}
                        />
                    </SimpleGrid>
                )}

                <Group justify="flex-end">
                    <Button onClick={onClose} variant="subtle">
                        {t('common.action.cancel')}
                    </Button>
                    <Button
                        color="teal"
                        disabled={!!portError || seedError}
                        loading={isSaving}
                        onClick={() => void handleSave()}
                    >
                        {t('mieru.page.component.save-and-sync')}
                    </Button>
                </Group>
            </Stack>
        </Modal>
    )
}
