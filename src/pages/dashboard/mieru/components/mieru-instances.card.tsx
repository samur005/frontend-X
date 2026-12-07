import {
    ActionIcon,
    Badge,
    Button,
    Card,
    Group,
    Stack,
    Table,
    Text,
    Title,
    Tooltip
} from '@mantine/core'
import { modals } from '@mantine/modals'
import { GetNodesCommand } from '@remnawave/backend-contract'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TbEdit, TbPlus, TbServer, TbTrash } from 'react-icons/tb'

import { useDeleteMieruInstance } from '@shared/api/hooks'
import { TMieruInstance, TMieruNodeStatus, TMieruView } from '@shared/api/mieru-contract'
import { useIsMobile } from '@shared/hooks'
import { emojiFlag } from '@shared/utils/misc/resolve-country-code'

import { MieruInstanceModal } from './mieru-instance.modal'

interface IProps {
    nodes: GetNodesCommand.Response['response']
    nodeStatus: TMieruNodeStatus[]
    onInvalidate: () => Promise<void>
    view: TMieruView
}

type TEditing = { instance: null | TMieruInstance; nodeUuid: string } | null

export function MieruInstancesCard(props: IProps) {
    const { nodes, nodeStatus, onInvalidate, view } = props
    const { t } = useTranslation()
    const isMobile = useIsMobile()
    const { mutateAsync: deleteInstance, isPending: isDeleting } = useDeleteMieruInstance()
    const [editing, setEditing] = useState<TEditing>(null)

    const instanceByNode = new Map(view.instances.map((item) => [item.nodeUuid, item]))
    const statusByNode = new Map(nodeStatus.map((item) => [item.nodeUuid, item]))

    const confirmRemove = (nodeUuid: string, nodeName: string) =>
        modals.openConfirmModal({
            title: t('mieru.page.component.remove-server'),
            centered: true,
            children: (
                <Text size="sm">
                    {t('mieru.page.component.remove-server-confirm', { node: nodeName })}
                </Text>
            ),
            labels: {
                confirm: t('mieru.page.component.remove-server'),
                cancel: t('common.action.cancel')
            },
            confirmProps: { color: 'red' },
            onConfirm: () => void deleteInstance({ route: { nodeUuid } }).then(() => onInvalidate())
        })

    return (
        <Card padding={isMobile ? 'md' : 'lg'} radius="md" withBorder>
            <Stack gap="sm">
                <Group gap="xs">
                    <TbServer size={20} />
                    <Title order={4}>{t('mieru.page.component.servers')}</Title>
                </Group>
                <Text c="dimmed" size="sm">
                    {t('mieru.page.component.servers-description')}
                </Text>
                <Table.ScrollContainer minWidth={640} type="native">
                    <Table highlightOnHover withTableBorder>
                        <Table.Thead>
                            <Table.Tr>
                                <Table.Th>{t('mieru.page.component.node')}</Table.Th>
                                <Table.Th>{t('mieru.page.component.server')}</Table.Th>
                                <Table.Th>{t('mieru.page.component.state')}</Table.Th>
                                <Table.Th />
                            </Table.Tr>
                        </Table.Thead>
                        <Table.Tbody>
                            {nodes.map((node) => {
                                const instance = instanceByNode.get(node.uuid) ?? null
                                const status = statusByNode.get(node.uuid)
                                return (
                                    <Table.Tr key={node.uuid}>
                                        <Table.Td>
                                            <Text fw={500}>
                                                {emojiFlag(node.countryCode)} {node.name}
                                            </Text>
                                            <Text c="dimmed" size="xs">
                                                {node.address}
                                            </Text>
                                        </Table.Td>
                                        <Table.Td>
                                            {instance ? (
                                                <Stack gap={2}>
                                                    <Text ff="monospace" size="sm">
                                                        :{instance.listenPort}/
                                                        {instance.transport.toLowerCase()}
                                                    </Text>
                                                    <Group gap={4}>
                                                        {instance.trafficPatternSeed !== null && (
                                                            <Badge size="xs" variant="light">
                                                                {t(
                                                                    'mieru.page.component.traffic-pattern-badge'
                                                                )}
                                                            </Badge>
                                                        )}
                                                        {instance.endpoint && (
                                                            <Badge
                                                                color="gray"
                                                                size="xs"
                                                                variant="outline"
                                                            >
                                                                {instance.endpoint}
                                                            </Badge>
                                                        )}
                                                    </Group>
                                                </Stack>
                                            ) : (
                                                <Text c="dimmed" size="sm">
                                                    {t('mieru.page.component.no-server')}
                                                </Text>
                                            )}
                                        </Table.Td>
                                        <Table.Td>
                                            <MieruNodeState
                                                hasInstance={!!instance}
                                                status={status}
                                            />
                                        </Table.Td>
                                        <Table.Td>
                                            <Group gap="xs" justify="flex-end" wrap="nowrap">
                                                {instance ? (
                                                    <>
                                                        <Tooltip
                                                            label={t(
                                                                'mieru.page.component.edit-server'
                                                            )}
                                                        >
                                                            <ActionIcon
                                                                aria-label={t(
                                                                    'mieru.page.component.edit-server'
                                                                )}
                                                                onClick={() =>
                                                                    setEditing({
                                                                        instance,
                                                                        nodeUuid: node.uuid
                                                                    })
                                                                }
                                                                variant="subtle"
                                                            >
                                                                <TbEdit size={16} />
                                                            </ActionIcon>
                                                        </Tooltip>
                                                        <Tooltip
                                                            label={t(
                                                                'mieru.page.component.remove-server'
                                                            )}
                                                        >
                                                            <ActionIcon
                                                                aria-label={t(
                                                                    'mieru.page.component.remove-server'
                                                                )}
                                                                color="red"
                                                                loading={isDeleting}
                                                                onClick={() =>
                                                                    confirmRemove(
                                                                        node.uuid,
                                                                        node.name
                                                                    )
                                                                }
                                                                variant="subtle"
                                                            >
                                                                <TbTrash size={16} />
                                                            </ActionIcon>
                                                        </Tooltip>
                                                    </>
                                                ) : (
                                                    <Button
                                                        leftSection={<TbPlus size={14} />}
                                                        onClick={() =>
                                                            setEditing({
                                                                instance: null,
                                                                nodeUuid: node.uuid
                                                            })
                                                        }
                                                        size="xs"
                                                        variant="light"
                                                    >
                                                        {t('mieru.page.component.add-server')}
                                                    </Button>
                                                )}
                                            </Group>
                                        </Table.Td>
                                    </Table.Tr>
                                )
                            })}
                        </Table.Tbody>
                    </Table>
                </Table.ScrollContainer>
            </Stack>
            {editing && (
                <MieruInstanceModal
                    defaults={view.config}
                    instance={editing.instance}
                    node={nodes.find((node) => node.uuid === editing.nodeUuid)!}
                    onClose={() => setEditing(null)}
                    onSaved={async () => {
                        setEditing(null)
                        await onInvalidate()
                    }}
                />
            )}
        </Card>
    )
}

function MieruNodeState(props: { hasInstance: boolean; status: TMieruNodeStatus | undefined }) {
    const { hasInstance, status } = props
    const { t } = useTranslation()
    if (!hasInstance) {
        return (
            <Text c="dimmed" size="sm">
                —
            </Text>
        )
    }
    if (!status) {
        return (
            <Badge color="gray" variant="light">
                {t('mieru.page.component.state-unknown')}
            </Badge>
        )
    }
    if (status.unreachable) {
        return (
            <Badge color="red" variant="light">
                {t('mieru.page.component.state-unreachable')}
            </Badge>
        )
    }
    if (status.supported === false || status.binaryFound === false) {
        return (
            <Tooltip label={t('mieru.page.component.state-unsupported-hint')}>
                <Badge color="orange" variant="light">
                    {t('mieru.page.component.state-unsupported')}
                </Badge>
            </Tooltip>
        )
    }
    const error = status.error || status.lastExit
    return (
        <Stack gap={2}>
            <Badge color={status.running ? 'teal' : 'orange'} variant="light">
                {status.running
                    ? t('mieru.page.component.state-running')
                    : t('mieru.page.component.state-stopped')}
            </Badge>
            <Text c={error ? 'red' : 'dimmed'} size="xs">
                {error ||
                    [
                        status.version ? `mita ${status.version}` : null,
                        status.users !== undefined
                            ? t('mieru.page.component.users-count', { count: status.users })
                            : null,
                        status.egress
                    ]
                        .filter(Boolean)
                        .join(' · ')}
            </Text>
        </Stack>
    )
}
