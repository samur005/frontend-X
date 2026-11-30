import {
    ActionIcon,
    Badge,
    Button,
    Card,
    Group,
    Stack,
    Switch,
    Table,
    Text,
    TextInput,
    Title,
    Tooltip
} from '@mantine/core'
import { modals } from '@mantine/modals'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TbFileDownload, TbKey, TbTrash, TbUsers } from 'react-icons/tb'

import { TAwgUserAccess } from '@shared/api/awg-contract'
import { useDeleteAwgUser, useUpsertAwgUser } from '@shared/api/hooks'
import { useIsMobile } from '@shared/hooks'

import { AwgUserConfigsModal } from './awg-user-configs.modal'
import { formatBytes } from './awg-utils'

interface IProps {
    hasInstances: boolean
    loading: boolean
    onInvalidate: () => Promise<void>
    users: TAwgUserAccess[]
}

export function AwgUsersCard(props: IProps) {
    const { hasInstances, loading, onInvalidate, users } = props
    const { t } = useTranslation()
    const isMobile = useIsMobile()
    const { mutateAsync: upsertUser, isPending: isUpdatingUser } = useUpsertAwgUser()
    const { mutateAsync: deleteUser, isPending: isDeletingUser } = useDeleteAwgUser()
    const [username, setUsername] = useState('')
    const [configsFor, setConfigsFor] = useState<null | TAwgUserAccess>(null)

    return (
        <Card padding={isMobile ? 'md' : 'lg'} radius="md" withBorder>
            <Stack gap="sm">
                <Group gap="xs">
                    <TbUsers size={20} />
                    <Title order={4}>{t('awg.page.component.user-access')}</Title>
                </Group>
                <Text c="dimmed" size="sm">
                    {t('awg.page.component.user-access-description')}
                </Text>
                <Group align="flex-end">
                    <TextInput
                        w={{ base: '100%', sm: 'auto' }}
                        label={t('awg.page.component.username')}
                        onChange={(event) => setUsername(event.currentTarget.value)}
                        placeholder={t('awg.page.component.username-placeholder')}
                        value={username}
                    />
                    <Tooltip
                        disabled={hasInstances}
                        label={t('awg.page.component.grant-needs-server')}
                    >
                        <Button
                            disabled={!username.trim() || !hasInstances}
                            loading={isUpdatingUser}
                            onClick={() =>
                                void upsertUser({
                                    variables: { username: username.trim(), enabled: true }
                                }).then(() => {
                                    setUsername('')
                                    return onInvalidate()
                                })
                            }
                        >
                            {t('awg.page.component.grant-access')}
                        </Button>
                    </Tooltip>
                </Group>
                {loading ? (
                    <Text size="sm">{t('awg.page.component.loading-users')}</Text>
                ) : users.length === 0 ? (
                    <Text c="dimmed" size="sm">
                        {t('awg.page.component.no-users')}
                    </Text>
                ) : (
                    <Table.ScrollContainer minWidth={640} type="native">
                        <Table highlightOnHover withTableBorder>
                            <Table.Thead>
                                <Table.Tr>
                                    <Table.Th>{t('awg.page.component.user')}</Table.Th>
                                    <Table.Th>{t('awg.page.component.status')}</Table.Th>
                                    <Table.Th>{t('awg.page.component.peers')}</Table.Th>
                                    <Table.Th>{t('awg.page.component.traffic')}</Table.Th>
                                    <Table.Th />
                                </Table.Tr>
                            </Table.Thead>
                            <Table.Tbody>
                                {users.map((user) => (
                                    <Table.Tr key={user.userId}>
                                        <Table.Td>
                                            <Text fw={500}>{user.username}</Text>
                                            <Text c="dimmed" size="xs">
                                                {user.shortUuid}
                                            </Text>
                                        </Table.Td>
                                        <Table.Td>
                                            <Group gap="xs" wrap="nowrap">
                                                <Switch
                                                    checked={user.enabled}
                                                    onChange={(event) =>
                                                        void upsertUser({
                                                            variables: {
                                                                userId: user.userId,
                                                                enabled: event.currentTarget.checked
                                                            }
                                                        }).then(() => onInvalidate())
                                                    }
                                                    size="sm"
                                                />
                                                <Badge variant="light">{user.status}</Badge>
                                                <Badge
                                                    color={user.grantedManually ? 'violet' : 'cyan'}
                                                    variant="outline"
                                                >
                                                    {user.grantedManually
                                                        ? t('awg.page.component.access-manual')
                                                        : t('awg.page.component.access-squad')}
                                                </Badge>
                                            </Group>
                                        </Table.Td>
                                        <Table.Td>
                                            <Group gap={4}>
                                                {user.peers.map((peer) => (
                                                    <Tooltip
                                                        key={peer.instanceUuid}
                                                        label={
                                                            peer.bound
                                                                ? peer.address
                                                                : t(
                                                                      'awg.page.component.peer-detached'
                                                                  )
                                                        }
                                                    >
                                                        <Badge
                                                            color={
                                                                peer.bound && peer.enabled
                                                                    ? 'teal'
                                                                    : 'gray'
                                                            }
                                                            size="sm"
                                                            variant={
                                                                peer.bound ? 'light' : 'outline'
                                                            }
                                                        >
                                                            {peer.nodeName}
                                                        </Badge>
                                                    </Tooltip>
                                                ))}
                                            </Group>
                                        </Table.Td>
                                        <Table.Td>
                                            ↓ {formatBytes(user.reportedDownBytes)} / ↑{' '}
                                            {formatBytes(user.reportedUpBytes)}
                                        </Table.Td>
                                        <Table.Td>
                                            <Group gap="xs" justify="flex-end" wrap="nowrap">
                                                <Button
                                                    leftSection={<TbFileDownload size={14} />}
                                                    onClick={() => setConfigsFor(user)}
                                                    size="xs"
                                                    variant="light"
                                                >
                                                    {t('awg.page.component.configs')}
                                                </Button>
                                                <Tooltip
                                                    label={t('awg.page.component.rotate-keys')}
                                                >
                                                    <ActionIcon
                                                        aria-label={t(
                                                            'awg.page.component.rotate-keys'
                                                        )}
                                                        loading={isUpdatingUser}
                                                        onClick={() =>
                                                            modals.openConfirmModal({
                                                                title: t(
                                                                    'awg.page.component.rotate-keys'
                                                                ),
                                                                centered: true,
                                                                children: (
                                                                    <Text size="sm">
                                                                        {t(
                                                                            'awg.page.component.rotate-keys-confirm',
                                                                            {
                                                                                username:
                                                                                    user.username
                                                                            }
                                                                        )}
                                                                    </Text>
                                                                ),
                                                                labels: {
                                                                    confirm: t(
                                                                        'awg.page.component.rotate-keys'
                                                                    ),
                                                                    cancel: t(
                                                                        'common.action.cancel'
                                                                    )
                                                                },
                                                                onConfirm: () =>
                                                                    void upsertUser({
                                                                        variables: {
                                                                            userId: user.userId,
                                                                            rotateKeys: true
                                                                        }
                                                                    }).then(() => onInvalidate())
                                                            })
                                                        }
                                                        variant="subtle"
                                                    >
                                                        <TbKey size={16} />
                                                    </ActionIcon>
                                                </Tooltip>
                                                <Tooltip label={t('awg.page.component.revoke')}>
                                                    <ActionIcon
                                                        aria-label={t('awg.page.component.revoke')}
                                                        color="red"
                                                        loading={isDeletingUser}
                                                        onClick={() =>
                                                            modals.openConfirmModal({
                                                                title: t(
                                                                    'awg.page.component.revoke'
                                                                ),
                                                                centered: true,
                                                                children: (
                                                                    <Text size="sm">
                                                                        {t(
                                                                            user.grantedManually
                                                                                ? 'awg.page.component.revoke-confirm'
                                                                                : 'awg.page.component.revoke-confirm-squad',
                                                                            {
                                                                                username:
                                                                                    user.username
                                                                            }
                                                                        )}
                                                                    </Text>
                                                                ),
                                                                labels: {
                                                                    confirm: t(
                                                                        'awg.page.component.revoke'
                                                                    ),
                                                                    cancel: t(
                                                                        'common.action.cancel'
                                                                    )
                                                                },
                                                                confirmProps: { color: 'red' },
                                                                onConfirm: () =>
                                                                    void deleteUser({
                                                                        route: {
                                                                            userId: String(
                                                                                user.userId
                                                                            )
                                                                        }
                                                                    }).then(() => onInvalidate())
                                                            })
                                                        }
                                                        variant="subtle"
                                                    >
                                                        <TbTrash size={16} />
                                                    </ActionIcon>
                                                </Tooltip>
                                            </Group>
                                        </Table.Td>
                                    </Table.Tr>
                                ))}
                            </Table.Tbody>
                        </Table>
                    </Table.ScrollContainer>
                )}
            </Stack>
            {configsFor && (
                <AwgUserConfigsModal onClose={() => setConfigsFor(null)} user={configsFor} />
            )}
        </Card>
    )
}
