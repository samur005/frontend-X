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
import { TbKey, TbLink, TbTrash, TbUsers } from 'react-icons/tb'

import { TAnytlsUser } from '@shared/api/anytls-contract'
import { useDeleteAnytlsUser, useUpsertAnytlsUser } from '@shared/api/hooks'
import { useIsMobile } from '@shared/hooks'

import { AnytlsUserLinksModal } from './anytls-user-links.modal'

interface IProps {
    hasInstances: boolean
    loading: boolean
    onInvalidate: () => Promise<void>
    users: TAnytlsUser[]
}

export function AnytlsUsersCard(props: IProps) {
    const { hasInstances, loading, onInvalidate, users } = props
    const { t } = useTranslation()
    const isMobile = useIsMobile()
    const { mutateAsync: upsertUser, isPending: isUpdatingUser } = useUpsertAnytlsUser()
    const { mutateAsync: deleteUser, isPending: isDeletingUser } = useDeleteAnytlsUser()
    const [username, setUsername] = useState('')
    const [linksFor, setLinksFor] = useState<null | TAnytlsUser>(null)

    const confirmRotate = (user: TAnytlsUser) =>
        modals.openConfirmModal({
            title: t('anytls.page.component.rotate-password'),
            centered: true,
            children: (
                <Text size="sm">
                    {t('anytls.page.component.rotate-password-confirm', {
                        username: user.username
                    })}
                </Text>
            ),
            labels: {
                confirm: t('anytls.page.component.rotate-password'),
                cancel: t('common.action.cancel')
            },
            onConfirm: () =>
                void upsertUser({
                    variables: { userId: user.userId, rotatePassword: true }
                }).then(() => onInvalidate())
        })

    const confirmRevoke = (user: TAnytlsUser) =>
        modals.openConfirmModal({
            title: t('anytls.page.component.revoke'),
            centered: true,
            children: (
                <Text size="sm">
                    {t(
                        user.grantedManually
                            ? 'anytls.page.component.revoke-confirm'
                            : 'anytls.page.component.revoke-confirm-squad',
                        { username: user.username }
                    )}
                </Text>
            ),
            labels: {
                confirm: t('anytls.page.component.revoke'),
                cancel: t('common.action.cancel')
            },
            confirmProps: { color: 'red' },
            onConfirm: () =>
                void deleteUser({ route: { userId: String(user.userId) } }).then(() =>
                    onInvalidate()
                )
        })

    return (
        <Card padding={isMobile ? 'md' : 'lg'} radius="md" withBorder>
            <Stack gap="sm">
                <Group gap="xs">
                    <TbUsers size={20} />
                    <Title order={4}>{t('anytls.page.component.user-access')}</Title>
                </Group>
                <Text c="dimmed" size="sm">
                    {t('anytls.page.component.user-access-description')}
                </Text>
                <Group align="flex-end">
                    <TextInput
                        label={t('anytls.page.component.username')}
                        onChange={(event) => setUsername(event.currentTarget.value)}
                        placeholder={t('anytls.page.component.username-placeholder')}
                        value={username}
                        w={{ base: '100%', sm: 'auto' }}
                    />
                    <Tooltip
                        disabled={hasInstances}
                        label={t('anytls.page.component.grant-needs-server')}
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
                            {t('anytls.page.component.grant-access')}
                        </Button>
                    </Tooltip>
                </Group>
                {loading ? (
                    <Text size="sm">{t('anytls.page.component.loading-users')}</Text>
                ) : users.length === 0 ? (
                    <Text c="dimmed" size="sm">
                        {t('anytls.page.component.no-users')}
                    </Text>
                ) : (
                    <Table.ScrollContainer minWidth={560} type="native">
                        <Table highlightOnHover withTableBorder>
                            <Table.Thead>
                                <Table.Tr>
                                    <Table.Th>{t('anytls.page.component.user')}</Table.Th>
                                    <Table.Th>{t('anytls.page.component.status')}</Table.Th>
                                    <Table.Th />
                                </Table.Tr>
                            </Table.Thead>
                            <Table.Tbody>
                                {users.map((user) => (
                                    <Table.Tr key={user.userId}>
                                        <Table.Td>
                                            <Text fw={500}>{user.username}</Text>
                                            {user.name !== user.username && (
                                                <Text c="dimmed" size="xs">
                                                    {user.name}
                                                </Text>
                                            )}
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
                                                <Badge
                                                    color={user.grantedManually ? 'violet' : 'cyan'}
                                                    variant="outline"
                                                >
                                                    {user.grantedManually
                                                        ? t('anytls.page.component.access-manual')
                                                        : t('anytls.page.component.access-squad')}
                                                </Badge>
                                                {!user.hasPassword && (
                                                    <Badge color="orange" variant="light">
                                                        {t('anytls.page.component.no-password')}
                                                    </Badge>
                                                )}
                                            </Group>
                                        </Table.Td>
                                        <Table.Td>
                                            <Group gap="xs" justify="flex-end" wrap="nowrap">
                                                <Button
                                                    leftSection={<TbLink size={14} />}
                                                    onClick={() => setLinksFor(user)}
                                                    size="xs"
                                                    variant="light"
                                                >
                                                    {t('anytls.page.component.links')}
                                                </Button>
                                                <Tooltip
                                                    label={t(
                                                        'anytls.page.component.rotate-password'
                                                    )}
                                                >
                                                    <ActionIcon
                                                        aria-label={t(
                                                            'anytls.page.component.rotate-password'
                                                        )}
                                                        loading={isUpdatingUser}
                                                        onClick={() => confirmRotate(user)}
                                                        variant="subtle"
                                                    >
                                                        <TbKey size={16} />
                                                    </ActionIcon>
                                                </Tooltip>
                                                <Tooltip label={t('anytls.page.component.revoke')}>
                                                    <ActionIcon
                                                        aria-label={t(
                                                            'anytls.page.component.revoke'
                                                        )}
                                                        color="red"
                                                        loading={isDeletingUser}
                                                        onClick={() => confirmRevoke(user)}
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
            {linksFor && <AnytlsUserLinksModal onClose={() => setLinksFor(null)} user={linksFor} />}
        </Card>
    )
}
