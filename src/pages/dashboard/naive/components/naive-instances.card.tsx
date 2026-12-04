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

import { TNaiveInstance, TNaiveView } from '@shared/api/naive-contract'
import { useDeleteNaiveInstance } from '@shared/api/hooks'
import { useIsMobile } from '@shared/hooks'
import { emojiFlag } from '@shared/utils/misc/resolve-country-code'

import { NaiveInstanceModal } from './naive-instance.modal'

interface IProps {
    nodes: GetNodesCommand.Response['response']
    onInvalidate: () => Promise<void>
    view: TNaiveView
}

type TEditing = { instance: null | TNaiveInstance; nodeUuid: string } | null

export function NaiveInstancesCard(props: IProps) {
    const { nodes, onInvalidate, view } = props
    const { t } = useTranslation()
    const isMobile = useIsMobile()
    const { mutateAsync: deleteInstance, isPending: isDeleting } = useDeleteNaiveInstance()
    const [editing, setEditing] = useState<TEditing>(null)

    const instanceByNode = new Map(view.instances.map((item) => [item.nodeUuid, item]))

    const confirmRemove = (nodeUuid: string, nodeName: string) =>
        modals.openConfirmModal({
            title: t('naive.page.component.remove-server'),
            centered: true,
            children: (
                <Text size="sm">
                    {t('naive.page.component.remove-server-confirm', { node: nodeName })}
                </Text>
            ),
            labels: {
                confirm: t('naive.page.component.remove-server'),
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
                    <Title order={4}>{t('naive.page.component.servers')}</Title>
                </Group>
                <Table.ScrollContainer minWidth={480} type="native">
                    <Table highlightOnHover withTableBorder>
                        <Table.Thead>
                            <Table.Tr>
                                <Table.Th>{t('naive.page.component.node')}</Table.Th>
                                <Table.Th>{t('naive.page.component.server')}</Table.Th>
                                <Table.Th />
                            </Table.Tr>
                        </Table.Thead>
                        <Table.Tbody>
                            {nodes.map((node) => {
                                const instance = instanceByNode.get(node.uuid) ?? null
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
                                                        :{instance.listenPort} (
                                                        {instance.network || 'both'})
                                                    </Text>
                                                    <Badge size="xs" variant="light">
                                                        {instance.certSource}
                                                    </Badge>
                                                </Stack>
                                            ) : (
                                                <Text c="dimmed" size="sm">
                                                    {t('naive.page.component.no-server')}
                                                </Text>
                                            )}
                                        </Table.Td>
                                        <Table.Td>
                                            <Group gap="xs" justify="flex-end" wrap="nowrap">
                                                {instance ? (
                                                    <>
                                                        <Tooltip label={t('naive.page.component.edit-server')}>
                                                            <ActionIcon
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
                                                        <Tooltip label={t('naive.page.component.remove-server')}>
                                                            <ActionIcon
                                                                color="red"
                                                                loading={isDeleting}
                                                                onClick={() =>
                                                                    confirmRemove(node.uuid, node.name)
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
                                                        {t('naive.page.component.add-server')}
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
                <NaiveInstanceModal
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
