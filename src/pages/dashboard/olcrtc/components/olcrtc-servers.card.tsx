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

import { useDeleteOlcrtcServer, useGetOlcrtcServerStatus } from '@shared/api/hooks'
import { OLCRTC_PROVIDER_LABELS, TOlcrtcServer, TOlcrtcView } from '@shared/api/olcrtc-contract'
import { useIsMobile } from '@shared/hooks'
import { emojiFlag } from '@shared/utils/misc/resolve-country-code'

import { OlcrtcServerModal } from './olcrtc-server.modal'

interface IProps {
    nodes: GetNodesCommand.Response['response']
    onInvalidate: () => Promise<void>
    view: TOlcrtcView
}

type TEditing = { nodeUuid: string; server: null | TOlcrtcServer } | null

export function OlcrtcServersCard(props: IProps) {
    const { nodes, onInvalidate, view } = props
    const { t } = useTranslation()
    const isMobile = useIsMobile()
    const { mutateAsync: deleteServer, isPending: isDeleting } = useDeleteOlcrtcServer()
    const [editing, setEditing] = useState<TEditing>(null)

    const serverByNode = new Map(view.servers.map((item) => [item.nodeUuid, item]))

    const confirmDelete = (server: TOlcrtcServer) =>
        modals.openConfirmModal({
            title: t('olcrtc.page.remove-server'),
            centered: true,
            children: (
                <Text size="sm">
                    {t('olcrtc.page.remove-server-confirm', { node: server.nodeName })}
                </Text>
            ),
            labels: { confirm: t('olcrtc.page.remove-server'), cancel: t('common.action.cancel') },
            confirmProps: { color: 'red' },
            onConfirm: () =>
                void deleteServer({ route: { uuid: server.uuid } }).then(() => onInvalidate())
        })

    return (
        <Card padding={isMobile ? 'md' : 'lg'} radius="md" withBorder>
            <Stack gap="sm">
                <Group gap="xs">
                    <TbServer size={20} />
                    <Title order={4}>{t('olcrtc.page.servers')}</Title>
                </Group>
                <Text c="dimmed" size="sm">
                    {t('olcrtc.page.servers-description')}
                </Text>
                <Table.ScrollContainer minWidth={720} type="native">
                    <Table highlightOnHover withTableBorder>
                        <Table.Thead>
                            <Table.Tr>
                                <Table.Th>{t('olcrtc.page.node')}</Table.Th>
                                <Table.Th>{t('olcrtc.page.server')}</Table.Th>
                                <Table.Th>{t('olcrtc.page.state')}</Table.Th>
                                <Table.Th />
                            </Table.Tr>
                        </Table.Thead>
                        <Table.Tbody>
                            {nodes.map((node) => {
                                const server = serverByNode.get(node.uuid) ?? null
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
                                        <Table.Td maw={340}>
                                            {server ? (
                                                <Stack gap={2}>
                                                    <Group gap={4}>
                                                        <Badge size="xs" variant="light">
                                                            {
                                                                OLCRTC_PROVIDER_LABELS[
                                                                    server.provider
                                                                ]
                                                            }
                                                        </Badge>
                                                        <Badge
                                                            color="gray"
                                                            size="xs"
                                                            variant="light"
                                                        >
                                                            {server.effectiveTransport}
                                                        </Badge>
                                                        {!server.enabled && (
                                                            <Badge
                                                                color="gray"
                                                                size="xs"
                                                                variant="outline"
                                                            >
                                                                {t('olcrtc.page.server-disabled')}
                                                            </Badge>
                                                        )}
                                                        {server.autoGenerateRoom && (
                                                            <Badge
                                                                color="grape"
                                                                size="xs"
                                                                variant="outline"
                                                            >
                                                                {t('olcrtc.page.auto-room')}
                                                            </Badge>
                                                        )}
                                                    </Group>
                                                    <Text
                                                        c={server.roomId ? undefined : 'dimmed'}
                                                        ff="monospace"
                                                        size="xs"
                                                        style={{ overflowWrap: 'anywhere' }}
                                                    >
                                                        {server.roomId ||
                                                            t('olcrtc.page.room-pending')}
                                                    </Text>
                                                </Stack>
                                            ) : (
                                                <Text c="dimmed" size="sm">
                                                    {t('olcrtc.page.no-server')}
                                                </Text>
                                            )}
                                        </Table.Td>
                                        <Table.Td>
                                            {server ? (
                                                <OlcrtcServerState server={server} />
                                            ) : (
                                                <Text c="dimmed" size="sm">
                                                    —
                                                </Text>
                                            )}
                                        </Table.Td>
                                        <Table.Td>
                                            <Group gap="xs" justify="flex-end" wrap="nowrap">
                                                {server ? (
                                                    <>
                                                        <Tooltip
                                                            label={t('olcrtc.page.edit-server')}
                                                        >
                                                            <ActionIcon
                                                                aria-label={t(
                                                                    'olcrtc.page.edit-server'
                                                                )}
                                                                onClick={() =>
                                                                    setEditing({
                                                                        server,
                                                                        nodeUuid: node.uuid
                                                                    })
                                                                }
                                                                variant="subtle"
                                                            >
                                                                <TbEdit size={16} />
                                                            </ActionIcon>
                                                        </Tooltip>
                                                        <Tooltip
                                                            label={t('olcrtc.page.remove-server')}
                                                        >
                                                            <ActionIcon
                                                                aria-label={t(
                                                                    'olcrtc.page.remove-server'
                                                                )}
                                                                color="red"
                                                                loading={isDeleting}
                                                                onClick={() =>
                                                                    confirmDelete(server)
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
                                                                server: null,
                                                                nodeUuid: node.uuid
                                                            })
                                                        }
                                                        size="xs"
                                                        variant="light"
                                                    >
                                                        {t('olcrtc.page.add-server')}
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
                <OlcrtcServerModal
                    node={nodes.find((node) => node.uuid === editing.nodeUuid)!}
                    onClose={() => setEditing(null)}
                    onSaved={async () => {
                        setEditing(null)
                        await onInvalidate()
                    }}
                    server={editing.server}
                    settings={view.settings}
                />
            )}
        </Card>
    )
}

const LINK_COLORS: Record<string, string> = {
    up: 'teal',
    connecting: 'yellow',
    down: 'red'
}

const LINK_LABEL_KEYS = {
    up: 'olcrtc.page.link-up',
    connecting: 'olcrtc.page.link-connecting',
    down: 'olcrtc.page.link-down'
} as const

/** Live sidecar state: link up / connecting / down and the key count. */
export function OlcrtcServerState(props: { server: TOlcrtcServer }) {
    const { server } = props
    const { t } = useTranslation()
    const { data: status, isLoading } = useGetOlcrtcServerStatus({
        route: { uuid: server.uuid }
    })

    if (isLoading) {
        return (
            <Badge color="gray" variant="light">
                {t('olcrtc.page.state-loading')}
            </Badge>
        )
    }
    if (!status) {
        return (
            <Badge color="gray" variant="light">
                {t('olcrtc.page.state-unknown')}
            </Badge>
        )
    }
    if (status.unreachable) {
        return (
            <Tooltip label={status.error ?? ''} multiline w={260}>
                <Badge color="red" variant="light">
                    {t('olcrtc.page.state-unreachable')}
                </Badge>
            </Tooltip>
        )
    }
    if (status.supported === false || status.binaryFound === false) {
        return (
            <Tooltip label={t('olcrtc.page.state-unsupported-hint')} multiline w={260}>
                <Badge color="orange" variant="light">
                    {t('olcrtc.page.state-unsupported')}
                </Badge>
            </Tooltip>
        )
    }
    if (!status.running) {
        return (
            <Stack gap={2}>
                <Badge color="orange" variant="light">
                    {t('olcrtc.page.state-stopped')}
                </Badge>
                {(status.error || status.lastExit) && (
                    <Text c="dimmed" size="xs" style={{ overflowWrap: 'anywhere' }}>
                        {status.error || status.lastExit}
                    </Text>
                )}
            </Stack>
        )
    }
    const link = status.link ?? 'unknown'
    return (
        <Stack gap={2}>
            <Badge color={LINK_COLORS[link] ?? 'gray'} variant="light">
                {t(
                    LINK_LABEL_KEYS[link as keyof typeof LINK_LABEL_KEYS] ??
                        'olcrtc.page.link-unknown'
                )}
            </Badge>
            <Text c="dimmed" size="xs">
                {[
                    t('olcrtc.page.keys-count', { count: status.keys ?? 0 }),
                    status.version ? `v${status.version}` : null,
                    status.error || null
                ]
                    .filter(Boolean)
                    .join(' · ')}
            </Text>
        </Stack>
    )
}
