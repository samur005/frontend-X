import { Alert, Select, Stack, Text } from '@mantine/core'
import { GetNodesCommand } from '@remnawave/backend-contract'
import { useTranslation } from 'react-i18next'
import { TbAlertTriangle, TbCircleCheck, TbInfoCircle } from 'react-icons/tb'

import { useGetAnytls } from '@shared/api/hooks'
import { isPrivateOrLocalPeerHost, resolveAnytlsHostServer } from '@shared/api/hosts-contract'
import { emojiFlag } from '@shared/utils/misc/resolve-country-code'

interface IProps {
    address: string | undefined
    error?: React.ReactNode
    nodes: GetNodesCommand.Response['response']
    onNodeChange: (nodeUuid: null | string) => void
    port: number | undefined
    selectedNodeUuid: null | string
}

/**
 * AnyTLS host: no Xray inbound. The host is bound to exactly one node that has
 * an AnyTLS server (sing-box sidecar) and becomes a separate anytls:// entry in
 * the subscription, with its own remark. Mirrors AwgHostSection.
 */
export function AnytlsHostSection(props: IProps) {
    const { address, error, nodes, onNodeChange, port, selectedNodeUuid } = props
    const { t } = useTranslation()
    const { data: anytls } = useGetAnytls()

    const node = nodes.find((item) => item.uuid === selectedNodeUuid)
    const instance = node
        ? anytls?.instances.find((item) => item.nodeUuid === node.uuid)
        : undefined
    const resolved =
        node && instance
            ? resolveAnytlsHostServer({
                  hostAddress: address,
                  hostPort: port,
                  instanceEndpoint: instance.endpoint,
                  listenPort: instance.listenPort,
                  nodeAddress: node.address
              })
            : null
    const addressIsPrivate = !!(address ?? '').trim() && isPrivateOrLocalPeerHost(address ?? '')

    let warning: null | string = null
    if (node && anytls) {
        if (!anytls.config.enabled) {
            warning = t('anytls-host.warning-disabled')
        } else if (!instance) {
            warning = t('anytls-host.warning-no-server')
        } else if (addressIsPrivate) {
            warning = t('anytls-host.warning-private-address')
        } else if (!resolved) {
            warning = t('anytls-host.warning-no-peer')
        } else if (resolved.port === 443) {
            warning = t('anytls-host.warning-port-443')
        }
    }
    const portMismatch = !!(instance && port && port > 0 && port !== instance.listenPort)

    return (
        <Stack gap="xs">
            <Select
                data={nodes.map((item) => {
                    const hasServer = !!anytls?.instances.some((i) => i.nodeUuid === item.uuid)
                    return {
                        label: `${emojiFlag(item.countryCode)} ${item.name}${
                            hasServer ? '' : ` — ${t('anytls-host.no-server-suffix')}`
                        }`,
                        value: item.uuid
                    }
                })}
                description={t('anytls-host.node-description')}
                error={error}
                label={t('anytls-host.node')}
                onChange={onNodeChange}
                required
                searchable
                value={selectedNodeUuid}
            />

            {node && warning && (
                <Alert color="orange" icon={<TbAlertTriangle size={18} />} variant="light">
                    <Text size="sm">{warning}</Text>
                </Alert>
            )}

            {node && !warning && resolved && (
                <Alert color="teal" icon={<TbCircleCheck size={18} />} variant="light">
                    <Text size="sm">
                        {t('anytls-host.peer-ok', {
                            endpoint: `${resolved.server}:${resolved.port}`,
                            source: t(`anytls-host.source-${resolved.source}`)
                        })}
                    </Text>
                </Alert>
            )}

            {portMismatch && (
                <Alert color="blue" icon={<TbInfoCircle size={18} />} variant="light">
                    <Text size="sm">
                        {t('anytls-host.port-mismatch', {
                            port,
                            listenPort: instance!.listenPort
                        })}
                    </Text>
                </Alert>
            )}

            <Text c="dimmed" size="xs">
                {t('anytls-host.address-order')}
            </Text>

            {instance?.certSource === 'auto' && !instance.sni && !anytls?.config.defaultSni && (
                <Text c="dimmed" size="xs">
                    {instance.autoCertDomain
                        ? t('anytls-host.auto-sni-found', { domain: instance.autoCertDomain })
                        : t('anytls-host.auto-sni-pending')}
                </Text>
            )}
        </Stack>
    )
}
