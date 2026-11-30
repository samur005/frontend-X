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

import { TAwgInstance, TAwgNodeStatus, TAwgView } from '@shared/api/awg-contract'
import { useDeleteAwgInstance } from '@shared/api/hooks'
import { useIsMobile } from '@shared/hooks'
import { emojiFlag } from '@shared/utils/misc/resolve-country-code'

import { AwgInstanceModal } from './awg-instance.modal'

interface IProps {
    nodes: GetNodesCommand.Response['response']
    nodeStatus: TAwgNodeStatus[]
    onInvalidate: () => Promise<void>
    view: TAwgView
}

type TEditing = { instance: null | TAwgInstance; nodeUuid: string } | null

export function AwgInstancesCard(props: IProps) {
    const { nodes, nodeStatus, onInvalidate, view } = props
    const { t } = useTranslation()
    const isMobile = useIsMobile()
    const { mutateAsync: deleteInstance, isPending: isDeleting } = useDeleteAwgInstance()
    const [editing, setEditing] = useState<TEditing>(null)

    const instanceByNode = new Map(view.instances.map((item) => [item.nodeUuid, item]))
    const statusByNode = new Map(nodeStatus.map((item) => [item.nodeUuid, item]))

    return (
        <Card padding={isMobile ? 'md' : 'lg'} radius="md" withBorder>
            <Stack gap="sm">
                <Group gap="xs">
                    <TbServer size={20} />
                    <Title order={4}>{t('awg.page.component.servers')}</Title>
                </Group>
                <Text c="dimmed" size="sm">
                    {t('awg.page.component.servers-description')}
                </Text>
                <Table.ScrollContainer minWidth={640} type="native">
                    <Table highlightOnHover withTableBorder>
                        <Table.Thead>
                            <Table.Tr>
                                <Table.Th>{t('awg.page.component.node')}</Table.Th>
                                <Table.Th>{t('awg.page.component.server')}</Table.Th>
                                <Table.Th>{t('awg.page.component.state')}</Table.Th>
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
                                                        :{instance.listenPort}/udp ·{' '}
                                                        {instance.subnet}
                                                    </Text>
                                                    <Group gap={4}>
                                                        <Badge size="xs" variant="light">
                                                            v{instance.version}
                                                        </Badge>
                                                        <Badge
                                                            color="gray"
                                                            size="xs"
                                                            variant="light"
                                                        >
                                                            {t('awg.page.component.peers-count', {
                                                                count: instance.peers
                                                            })}
                                                        </Badge>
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
                                                    {t('awg.page.component.no-server')}
                                                </Text>
                                            )}
                                        </Table.Td>
                                        <Table.Td>
                                            <AwgNodeState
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
                                                                'awg.page.component.edit-server'
                                                            )}
                                                        >
                                                            <ActionIcon
                                                                aria-label={t(
                                                                    'awg.page.component.edit-server'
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
                                                                'awg.page.component.remove-server'
                                                            )}
                                                        >
                                                            <ActionIcon
                                                                aria-label={t(
                                                                    'awg.page.component.remove-server'
                                                                )}
                                                                color="red"
                                                                loading={isDeleting}
                                                                onClick={() =>
                                                                    modals.openConfirmModal({
                                                                        title: t(
                                                                            'awg.page.component.remove-server'
                                                                        ),
                                                                        centered: true,
                                                                        children: (
                                                                            <Text size="sm">
                                                                                {t(
                                                                                    'awg.page.component.remove-server-confirm',
                                                                                    {
                                                                                        node: node.name
                                                                                    }
                                                                                )}
                                                                            </Text>
                                                                        ),
                                                                        labels: {
                                                                            confirm: t(
                                                                                'awg.page.component.remove-server'
                                                                            ),
                                                                            cancel: t(
                                                                                'common.action.cancel'
                                                                            )
                                                                        },
                                                                        confirmProps: {
                                                                            color: 'red'
                                                                        },
                                                                        onConfirm: () =>
                                                                            void deleteInstance({
                                                                                route: {
                                                                                    nodeUuid:
                                                                                        node.uuid
                                                                                }
                                                                            }).then(() =>
                                                                                onInvalidate()
                                                                            )
                                                                    })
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
                                                        {t('awg.page.component.add-server')}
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
                <AwgInstanceModal
                    defaultVersion={view.config.defaultVersion}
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

function AwgNodeState(props: { hasInstance: boolean; status: TAwgNodeStatus | undefined }) {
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
                {t('awg.page.component.state-unknown')}
            </Badge>
        )
    }
    if (status.unreachable) {
        return (
            <Badge color="red" variant="light">
                {t('awg.page.component.state-unreachable')}
            </Badge>
        )
    }
    if (status.supported === false) {
        return (
            <Tooltip label={t('awg.page.component.state-unsupported-hint')}>
                <Badge color="orange" variant="light">
                    {t('awg.page.component.state-unsupported')}
                </Badge>
            </Tooltip>
        )
    }
    return (
        <Stack gap={2}>
            <Badge color={status.running ? 'teal' : 'orange'} variant="light">
                {status.running
                    ? t('awg.page.component.state-running')
                    : t('awg.page.component.state-stopped')}
            </Badge>
            <Text c="dimmed" size="xs">
                {status.error ||
                    [
                        status.iface,
                        status.peers !== undefined
                            ? t('awg.page.component.online-of', {
                                  online: status.online ?? 0,
                                  peers: status.peers
                              })
                            : null,
                        status.egress
                    ]
                        .filter(Boolean)
                        .join(' · ')}
            </Text>
        </Stack>
    )
}
