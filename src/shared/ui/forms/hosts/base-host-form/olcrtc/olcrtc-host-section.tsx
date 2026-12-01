import { Alert, Select, Stack, Text } from '@mantine/core'
import { GetNodesCommand } from '@remnawave/backend-contract'
import { useTranslation } from 'react-i18next'
import { TbAlertTriangle, TbCircleCheck } from 'react-icons/tb'

import { useGetOlcrtc } from '@shared/api/hooks'
import { OLCRTC_PROVIDER_LABELS } from '@shared/api/olcrtc-contract'
import { emojiFlag } from '@shared/utils/misc/resolve-country-code'

interface IProps {
    error?: React.ReactNode
    nodes: GetNodesCommand.Response['response']
    onNodeChange: (nodeUuid: null | string) => void
    selectedNodeUuid: null | string
}

/**
 * olcRTC host: no Xray inbound. The host is bound to one node running an olcRTC
 * server and becomes a separate olcrtc:// profile in the subscription, with its
 * own remark. Address and port are not used — clients reach the node through
 * the provider's conference room.
 */
export function OlcrtcHostSection(props: IProps) {
    const { error, nodes, onNodeChange, selectedNodeUuid } = props
    const { t } = useTranslation()
    const { data: olcrtc } = useGetOlcrtc()

    const node = nodes.find((item) => item.uuid === selectedNodeUuid)
    const server = node ? olcrtc?.servers.find((item) => item.nodeUuid === node.uuid) : undefined

    let warning: null | string = null
    if (node && olcrtc) {
        if (!olcrtc.settings.enabled) {
            warning = t('olcrtc-host.warning-disabled')
        } else if (!server) {
            warning = t('olcrtc-host.warning-no-server')
        } else if (!server.enabled) {
            warning = t('olcrtc-host.warning-server-disabled')
        } else if (!server.roomId) {
            warning = t('olcrtc-host.warning-no-room')
        }
    }

    return (
        <Stack gap="xs">
            <Select
                data={nodes.map((item) => {
                    const hasServer = !!olcrtc?.servers.some((s) => s.nodeUuid === item.uuid)
                    return {
                        label: `${emojiFlag(item.countryCode)} ${item.name}${
                            hasServer ? '' : ` — ${t('olcrtc-host.no-server-suffix')}`
                        }`,
                        value: item.uuid
                    }
                })}
                description={t('olcrtc-host.node-description')}
                error={error}
                label={t('olcrtc-host.node')}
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

            {node && !warning && server && (
                <Alert color="teal" icon={<TbCircleCheck size={18} />} variant="light">
                    <Text size="sm" style={{ overflowWrap: 'anywhere' }}>
                        {t('olcrtc-host.server-ok', {
                            provider: OLCRTC_PROVIDER_LABELS[server.provider],
                            transport: server.effectiveTransport,
                            room: server.roomId
                        })}
                    </Text>
                </Alert>
            )}

            <Text c="dimmed" size="xs">
                {t('olcrtc-host.address-unused')}
            </Text>
        </Stack>
    )
}
