import {
    ActionIcon,
    Badge,
    Button,
    Card,
    Group,
    Modal,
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

import { useDeleteNaiveUser, useGetNaiveUserLink, useUpsertNaiveUser } from '@shared/api/hooks'
import { TNaiveUser, TNaiveUserLink } from '@shared/api/naive-contract'
import { useIsMobile } from '@shared/hooks'
import { QrCodeBuilder } from '@shared/ui/qr-code-builder'

interface IProps {
    hasInstances: boolean
    loading: boolean
    onInvalidate: () => Promise<void>
    users: TNaiveUser[]
}

export function NaiveUsersCard(props: IProps) {
    const { hasInstances, loading, onInvalidate, users } = props
    const { t } = useTranslation()
    const isMobile = useIsMobile()
    const { mutateAsync: upsertUser, isPending: isUpdatingUser } = useUpsertNaiveUser()
    const { mutateAsync: deleteUser, isPending: isDeletingUser } = useDeleteNaiveUser()
    const [username, setUsername] = useState('')
    const [linksUser, setLinksUser] = useState<TNaiveUser | null>(null)

    const confirmRotate = (user: TNaiveUser) =>
        modals.openConfirmModal({
            title: t('naive.page.component.rotate-password'),
            centered: true,
            children: (
                <Text size="sm">
                    {t('naive.page.component.rotate-password-confirm', { username: user.username })}
                </Text>
            ),
            labels: {
                confirm: t('naive.page.component.rotate-password'),
                cancel: t('common.action.cancel')
            },
            onConfirm: () =>
                void upsertUser({
                    variables: { userId: user.userId, rotatePassword: true }
                }).then(() => onInvalidate())
        })

    const confirmRevoke = (user: TNaiveUser) =>
        modals.openConfirmModal({
            title: t('naive.page.component.revoke'),
            centered: true,
            children: (
                <Text size="sm">
                    {t('naive.page.component.revoke-confirm', { username: user.username })}
                </Text>
            ),
            labels: {
                confirm: t('naive.page.component.revoke'),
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
                    <Title order={4}>{t('naive.page.component.user-access')}</Title>
                </Group>
                <Group align="flex-end">
                    <TextInput
                        label={t('naive.page.component.username')}
                        onChange={(event) => setUsername(event.currentTarget.value)}
                        placeholder={t('naive.page.component.username-placeholder')}
                        value={username}
                        w={{ base: '100%', sm: 'auto' }}
                    />
                    <Tooltip
                        disabled={hasInstances}
                        label={t('naive.page.component.grant-needs-server')}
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
                            {t('naive.page.component.grant-access')}
                        </Button>
                    </Tooltip>
                </Group>
                {loading ? (
                    <Text size="sm">{t('naive.page.component.loading-users')}</Text>
                ) : users.length === 0 ? (
                    <Text c="dimmed" size="sm">
                        {t('naive.page.component.no-users')}
                    </Text>
                ) : (
                    <Table.ScrollContainer minWidth={480} type="native">
                        <Table highlightOnHover withTableBorder>
                            <Table.Thead>
                                <Table.Tr>
                                    <Table.Th>{t('naive.page.component.user')}</Table.Th>
                                    <Table.Th>{t('naive.page.component.status')}</Table.Th>
                                    <Table.Th />
                                </Table.Tr>
                            </Table.Thead>
                            <Table.Tbody>
                                {users.map((user) => (
                                    <Table.Tr key={user.userId}>
                                        <Table.Td>
                                            <Text fw={500}>{user.username}</Text>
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
                                                        ? t('naive.page.component.access-manual')
                                                        : t('naive.page.component.access-squad')}
                                                </Badge>
                                            </Group>
                                        </Table.Td>
                                        <Table.Td>
                                            <Group gap="xs" justify="flex-end" wrap="nowrap">
                                                <Tooltip
                                                    label={t('naive.page.component.show-links')}
                                                >
                                                    <ActionIcon
                                                        onClick={() => setLinksUser(user)}
                                                        variant="subtle"
                                                    >
                                                        <TbLink size={16} />
                                                    </ActionIcon>
                                                </Tooltip>
                                                <Tooltip
                                                    label={t(
                                                        'naive.page.component.rotate-password'
                                                    )}
                                                >
                                                    <ActionIcon
                                                        loading={isUpdatingUser}
                                                        onClick={() => confirmRotate(user)}
                                                        variant="subtle"
                                                    >
                                                        <TbKey size={16} />
                                                    </ActionIcon>
                                                </Tooltip>
                                                <Tooltip label={t('naive.page.component.revoke')}>
                                                    <ActionIcon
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
            {linksUser && <NaiveLinksModal onClose={() => setLinksUser(null)} user={linksUser} />}
        </Card>
    )
}

function NaiveLinksModal(props: { onClose: () => void; user: TNaiveUser }) {
    const { onClose, user } = props
    const { t } = useTranslation()
    const { data, isLoading } = useGetNaiveUserLink({
        route: { userId: String(user.userId) }
    })
    const links: TNaiveUserLink[] = data?.links ?? []

    return (
        <Modal
            centered
            onClose={onClose}
            opened
            size="md"
            title={t('naive.page.component.links-for', { username: user.username })}
        >
            <Stack gap="md">
                {isLoading ? (
                    <Text size="sm">{t('naive.page.component.loading-links')}</Text>
                ) : links.length === 0 ? (
                    <Text c="dimmed" size="sm">
                        {t('naive.page.component.no-links')}
                    </Text>
                ) : (
                    links.map((link) => (
                        <Stack key={link.uri} gap="xs">
                            <Text fw={500} size="sm">
                                {link.remark} — {link.server}:{link.port}
                            </Text>
                            <QrCodeBuilder data={link.uri} title={link.remark} />
                            <TextInput
                                readOnly
                                styles={{ input: { fontFamily: 'monospace', fontSize: 12 } }}
                                value={link.uri}
                            />
                        </Stack>
                    ))
                )}
            </Stack>
        </Modal>
    )
}
