import { Alert, Select, Stack, Text } from '@mantine/core'
import { GetNodesCommand } from '@remnawave/backend-contract'
import { useTranslation } from 'react-i18next'
import { TbAlertTriangle, TbCircleCheck, TbInfoCircle } from 'react-icons/tb'

import { useGetMieru } from '@shared/api/hooks'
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
 * mieru host: no Xray inbound. The host is bound to exactly one node that has
 * a mieru server (official mita sidecar) and becomes a separate mierus:// entry in
 * the subscription, with its own remark. Mirrors AwgHostSection.
 */
export function MieruHostSection(props: IProps) {
    const { address, error, nodes, onNodeChange, port, selectedNodeUuid } = props
    const { t } = useTranslation()
    const { data: mieru } = useGetMieru()

    const node = nodes.find((item) => item.uuid === selectedNodeUuid)
    const instance = node ? mieru?.instances.find((item) => item.nodeUuid === node.uuid) : undefined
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
    if (node && mieru) {
        if (!mieru.config.enabled) {
            warning = t('mieru-host.warning-disabled')
        } else if (!instance) {
            warning = t('mieru-host.warning-no-server')
        } else if (addressIsPrivate) {
            warning = t('mieru-host.warning-private-address')
        } else if (!resolved) {
            warning = t('mieru-host.warning-no-peer')
        } else if (resolved.port === 443) {
            warning = t('mieru-host.warning-port-443')
        }
    }
    const portMismatch = !!(instance && port && port > 0 && port !== instance.listenPort)

    return (
        <Stack gap="xs">
            <Select
                data={nodes.map((item) => {
                    const hasServer = !!mieru?.instances.some((i) => i.nodeUuid === item.uuid)
                    return {
                        label: `${emojiFlag(item.countryCode)} ${item.name}${
                            hasServer ? '' : ` — ${t('mieru-host.no-server-suffix')}`
                        }`,
                        value: item.uuid
                    }
                })}
                description={t('mieru-host.node-description')}
                error={error}
                label={t('mieru-host.node')}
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
                        {t('mieru-host.peer-ok', {
                            endpoint: `${resolved.server}:${resolved.port}`,
                            source: t(`mieru-host.source-${resolved.source}`)
                        })}
                    </Text>
                </Alert>
            )}

            {portMismatch && (
                <Alert color="blue" icon={<TbInfoCircle size={18} />} variant="light">
                    <Text size="sm">
                        {t('mieru-host.port-mismatch', {
                            port,
                            listenPort: instance!.listenPort
                        })}
                    </Text>
                </Alert>
            )}

            <Text c="dimmed" size="xs">
                {t('mieru-host.address-order')}
            </Text>
        </Stack>
    )
}
