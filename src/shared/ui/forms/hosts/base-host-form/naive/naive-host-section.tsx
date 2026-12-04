import { Alert, Select, Stack, Text } from '@mantine/core'
import { GetNodesCommand } from '@remnawave/backend-contract'
import { useTranslation } from 'react-i18next'
import { TbAlertTriangle, TbInfoCircle } from 'react-icons/tb'

import { isPrivateOrLocalPeerHost, resolveNaiveHostServer } from '@shared/api/hosts-contract'
import { emojiFlag } from '@shared/utils/misc/resolve-country-code'

interface IProps {
    address: string | undefined
    error?: React.ReactNode
    nodes: GetNodesCommand.Response['response']
    onNodeChange: (nodeUuid: null | string) => void
    port: number | undefined
    selectedNodeUuid: null | string
}

/** Naive host: no Xray inbound, bound to exactly one node. */
export function NaiveHostSection(props: IProps) {
    const { address, error, nodes, onNodeChange, port, selectedNodeUuid } = props
    const { t } = useTranslation()

    const node = nodes.find((item) => item.uuid === selectedNodeUuid)
    const resolved = node
        ? resolveNaiveHostServer({
              hostAddress: address,
              hostPort: port,
              instanceEndpoint: undefined,
              listenPort: port && port > 0 ? port : 443,
              nodeAddress: node.address
          })
        : null
    const addressIsPrivate = !!(address ?? '').trim() && isPrivateOrLocalPeerHost(address ?? '')

    return (
        <Stack gap="xs">
            <Select
                data={nodes.map((item) => ({
                    label: `${emojiFlag(item.countryCode)} ${item.name}`,
                    value: item.uuid
                }))}
                description={t('naive-host.node-description', 'Выберите ноду с NaiveProxy sidecar')}
                error={error}
                label={t('naive-host.node', 'Нода')}
                onChange={onNodeChange}
                required
                searchable
                value={selectedNodeUuid}
            />
            {addressIsPrivate && (
                <Alert color="yellow" icon={<TbAlertTriangle />} variant="light">
                    {t('naive-host.warning-private-address', 'Адрес приватный — клиенты не смогут подключиться')}
                </Alert>
            )}
            {resolved && (
                <Alert color="teal" icon={<TbInfoCircle />} variant="light">
                    <Text size="sm">
                        {t('naive-host.resolved', 'Сервер')}: {resolved.server}:{resolved.port}
                    </Text>
                </Alert>
            )}
        </Stack>
    )
}
