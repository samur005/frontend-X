import { Alert, Select, Stack, Text } from '@mantine/core'
import { GetNodesCommand } from '@remnawave/backend-contract'
import { useTranslation } from 'react-i18next'
import { TbAlertTriangle, TbCircleCheck, TbInfoCircle } from 'react-icons/tb'

import { useGetNaive } from '@shared/api/hooks'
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
 * naive host: no Xray inbound. Bound to exactly one node that has a naive
 * listener (sing-box sidecar) and becomes naive+https:// / naive+quic:// entries
 * in the subscription.
 */
export function NaiveHostSection(props: IProps) {
    const { address, error, nodes, onNodeChange, port, selectedNodeUuid } = props
    const { t } = useTranslation()
    const { data: naive } = useGetNaive()

    const node = nodes.find((item) => item.uuid === selectedNodeUuid)
    const instance = node
        ? naive?.instances.find((item) => item.nodeUuid === node.uuid)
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
    if (node && naive) {
        if (!naive.config.enabled) {
            warning = t('naive-host.warning-disabled')
        } else if (!instance) {
            warning = t('naive-host.warning-no-server')
        } else if (addressIsPrivate) {
            warning = t('naive-host.warning-private-address')
        } else if (!resolved) {
            warning = t('naive-host.warning-no-peer')
        } else if (resolved.port === 443) {
            warning = t('naive-host.warning-port-443')
        }
    }
    const portMismatch = !!(instance && port && port > 0 && port !== instance.listenPort)

    const sourceLabel =
        resolved?.source === 'host'
            ? t('naive-host.source-host')
            : resolved?.source === 'instance'
              ? t('naive-host.source-endpoint')
              : t('naive-host.source-node')

    return (
        <Stack gap="xs">
            <Select
                data={nodes.map((item) => {
                    const hasServer = !!naive?.instances.some((i) => i.nodeUuid === item.uuid)
                    return {
                        label: `${emojiFlag(item.countryCode)} ${item.name}${
                            hasServer ? '' : ` — ${t('naive-host.no-server-suffix')}`
                        }`,
                        value: item.uuid
                    }
                })}
                description={t('naive-host.node-description')}
                error={error}
                label={t('naive-host.node')}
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
                        {t('naive-host.peer-ok', {
                            endpoint: `${resolved.server}:${resolved.port}`,
                            source: sourceLabel
                        })}
                    </Text>
                </Alert>
            )}

            {portMismatch && (
                <Alert color="blue" icon={<TbInfoCircle size={18} />} variant="light">
                    <Text size="sm">
                        {t('naive-host.port-mismatch', {
                            port,
                            listenPort: instance!.listenPort
                        })}
                    </Text>
                </Alert>
            )}

            <Text c="dimmed" size="xs">
                {t('naive-host.address-order')}
            </Text>

            {instance?.certSource === 'auto' && !instance.sni && !naive?.config.defaultSni && (
                <Text c="dimmed" size="xs">
                    {instance.autoCertDomain
                        ? t('naive-host.auto-sni-found', { domain: instance.autoCertDomain })
                        : t('naive-host.auto-sni-pending')}
                </Text>
            )}
        </Stack>
    )
}
