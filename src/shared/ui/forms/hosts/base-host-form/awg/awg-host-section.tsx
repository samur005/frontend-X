import { Alert, Select, Stack, Text } from '@mantine/core'
import { GetNodesCommand } from '@remnawave/backend-contract'
import { useTranslation } from 'react-i18next'
import { TbAlertTriangle, TbCircleCheck, TbInfoCircle } from 'react-icons/tb'

import { useGetAwg } from '@shared/api/hooks'
import { resolveAwgHostEndpoint } from '@shared/api/hosts-contract'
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
 * AWG host: no Xray inbound. The host is bound to exactly one node that has an
 * AWG server and becomes a separate vpn:// / .conf profile in the subscription,
 * with its own remark (location). Mirrors QwdttHostSection.
 */
export function AwgHostSection(props: IProps) {
    const { address, error, nodes, onNodeChange, port, selectedNodeUuid } = props
    const { t } = useTranslation()
    const { data: awg } = useGetAwg()

    const node = nodes.find((item) => item.uuid === selectedNodeUuid)
    const instance = node ? awg?.instances.find((item) => item.nodeUuid === node.uuid) : undefined
    const resolved =
        node && instance
            ? resolveAwgHostEndpoint({
                  hostAddress: address,
                  hostPort: port,
                  instanceEndpoint: instance.endpoint,
                  listenPort: instance.listenPort,
                  nodeAddress: node.address
              })
            : null

    let warning: null | string = null
    if (node && awg) {
        if (!awg.config.enabled) {
            warning = t('awg-host.warning-disabled')
        } else if (!instance) {
            warning = t('awg-host.warning-no-server')
        } else if (!resolved) {
            warning = (address ?? '').trim()
                ? t('awg-host.warning-private-address')
                : t('awg-host.warning-no-peer')
        }
    }
    const portMismatch = !!(instance && port && port > 0 && port !== instance.listenPort)

    return (
        <Stack gap="xs">
            <Select
                data={nodes.map((item) => {
                    const hasServer = !!awg?.instances.some((i) => i.nodeUuid === item.uuid)
                    return {
                        label: `${emojiFlag(item.countryCode)} ${item.name}${
                            hasServer ? '' : ` — ${t('awg-host.no-server-suffix')}`
                        }`,
                        value: item.uuid
                    }
                })}
                description={t('awg-host.node-description')}
                error={error}
                label={t('awg-host.node')}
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

            {node && !warning && resolved && instance && (
                <Alert color="teal" icon={<TbCircleCheck size={18} />} variant="light">
                    <Text size="sm">
                        {t('awg-host.peer-ok', {
                            endpoint: resolved.endpoint,
                            source: t(`awg-host.source-${resolved.source}`),
                            version: instance.version
                        })}
                    </Text>
                </Alert>
            )}

            {portMismatch && (
                <Alert color="blue" icon={<TbInfoCircle size={18} />} variant="light">
                    <Text size="sm">
                        {t('awg-host.port-mismatch', {
                            port,
                            listenPort: instance!.listenPort
                        })}
                    </Text>
                </Alert>
            )}

            <Text c="dimmed" size="xs">
                {t('awg-host.address-order')}
            </Text>
        </Stack>
    )
}
