import {
    ActionIcon,
    Badge,
    Button,
    Card,
    Group,
    Pagination,
    Stack,
    Switch,
    Table,
    Text,
    TextInput,
    Title,
    Tooltip
} from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { modals } from '@mantine/modals'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TbKey, TbLink, TbRefresh, TbSearch, TbUsers } from 'react-icons/tb'

import { useGenerateOlcrtcKeys, useGetOlcrtcUsers, useUpdateOlcrtcUser } from '@shared/api/hooks'
import { TOlcrtcUser } from '@shared/api/olcrtc-contract'
import { useIsMobile } from '@shared/hooks'

import { OlcrtcUserConfigsModal } from './olcrtc-user-configs.modal'
import { formatBytes } from './olcrtc-utils'

const PAGE_SIZE = 25

interface IProps {
    enabled: boolean
    onInvalidate: () => Promise<void>
}

export function OlcrtcUsersCard(props: IProps) {
    const { enabled, onInvalidate } = props
    const { t } = useTranslation()
    const isMobile = useIsMobile()
    const [page, setPage] = useState(1)
    const [search, setSearch] = useState('')
    const [debouncedSearch] = useDebouncedValue(search.trim(), 300)
    const [configsFor, setConfigsFor] = useState<null | TOlcrtcUser>(null)

    const {
        data,
        isLoading,
        refetch: refetchUsers
    } = useGetOlcrtcUsers({
        query: {
            start: (page - 1) * PAGE_SIZE,
            size: PAGE_SIZE,
            ...(debouncedSearch ? { search: debouncedSearch } : {})
        }
    })
    const { mutateAsync: updateUser, isPending: isUpdatingUser } = useUpdateOlcrtcUser()
    const { mutateAsync: generateKeys, isPending: isGenerating } = useGenerateOlcrtcKeys()

    const refresh = async () => {
        await onInvalidate()
        await refetchUsers()
    }

    const users = data?.users ?? []
    const total = data?.total ?? 0
    const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))

    const confirmRotate = (user: TOlcrtcUser) =>
        modals.openConfirmModal({
            title: t('olcrtc.page.rotate-key'),
            centered: true,
            children: (
                <Text size="sm">
                    {t('olcrtc.page.rotate-key-confirm', { username: user.username })}
                </Text>
            ),
            labels: { confirm: t('olcrtc.page.rotate-key'), cancel: t('common.action.cancel') },
            confirmProps: { color: 'orange' },
            onConfirm: () =>
                void updateUser({
                    route: { userId: String(user.userId) },
                    variables: { rotateKey: true }
                }).then(() => refresh())
        })

    const confirmRotateAll = () =>
        modals.openConfirmModal({
            title: t('olcrtc.page.rotate-all'),
            centered: true,
            children: <Text size="sm">{t('olcrtc.page.rotate-all-confirm')}</Text>,
            labels: { confirm: t('olcrtc.page.rotate-all'), cancel: t('common.action.cancel') },
            confirmProps: { color: 'red' },
            onConfirm: () =>
                void generateKeys({ variables: { rotateAll: true } }).then(() => refresh())
        })

    return (
        <Card padding={isMobile ? 'md' : 'lg'} radius="md" withBorder>
            <Stack gap="sm">
                <Group justify="space-between">
                    <Group gap="xs">
                        <TbUsers size={20} />
                        <Title order={4}>{t('olcrtc.page.users')}</Title>
                        <Badge variant="light">{total}</Badge>
                    </Group>
                    <Group gap="xs">
                        <Button
                            leftSection={<TbKey size={14} />}
                            loading={isGenerating}
                            onClick={() =>
                                void generateKeys({ variables: {} }).then(() => refresh())
                            }
                            size="xs"
                            variant="light"
                        >
                            {t('olcrtc.page.generate-keys')}
                        </Button>
                        <Button
                            color="red"
                            leftSection={<TbRefresh size={14} />}
                            loading={isGenerating}
                            onClick={confirmRotateAll}
                            size="xs"
                            variant="subtle"
                        >
                            {t('olcrtc.page.rotate-all')}
                        </Button>
                    </Group>
                </Group>
                <Text c="dimmed" size="sm">
                    {t('olcrtc.page.users-description')}
                </Text>
                {!enabled && (
                    <Text c="orange" size="sm">
                        {t('olcrtc.page.disabled-hint')}
                    </Text>
                )}
                <TextInput
                    leftSection={<TbSearch size={14} />}
                    onChange={(event) => {
                        setSearch(event.currentTarget.value)
                        setPage(1)
                    }}
                    placeholder={t('olcrtc.page.search-users')}
                    value={search}
                />
                {isLoading ? (
                    <Text size="sm">{t('olcrtc.page.loading-users')}</Text>
                ) : users.length === 0 ? (
                    <Text c="dimmed" size="sm">
                        {t('olcrtc.page.no-users')}
                    </Text>
                ) : (
                    <Table.ScrollContainer minWidth={640} type="native">
                        <Table highlightOnHover withTableBorder>
                            <Table.Thead>
                                <Table.Tr>
                                    <Table.Th>{t('olcrtc.page.user')}</Table.Th>
                                    <Table.Th>{t('olcrtc.page.status')}</Table.Th>
                                    <Table.Th>{t('olcrtc.page.key-id')}</Table.Th>
                                    <Table.Th>{t('olcrtc.page.traffic')}</Table.Th>
                                    <Table.Th />
                                </Table.Tr>
                            </Table.Thead>
                            <Table.Tbody>
                                {users.map((user) => (
                                    <Table.Tr key={user.userId}>
                                        <Table.Td>
                                            <Text fw={500} style={{ overflowWrap: 'anywhere' }}>
                                                {user.username}
                                            </Text>
                                            <Text c="dimmed" size="xs">
                                                {user.shortUuid}
                                            </Text>
                                        </Table.Td>
                                        <Table.Td>
                                            <Group gap="xs" wrap="nowrap">
                                                <Switch
                                                    aria-label={t('olcrtc.page.key-enabled')}
                                                    checked={user.enabled}
                                                    disabled={isUpdatingUser}
                                                    onChange={(event) =>
                                                        void updateUser({
                                                            route: { userId: String(user.userId) },
                                                            variables: {
                                                                enabled: event.currentTarget.checked
                                                            }
                                                        }).then(() => refresh())
                                                    }
                                                    size="sm"
                                                />
                                                <Badge
                                                    color={
                                                        user.status === 'ACTIVE' ? 'teal' : 'gray'
                                                    }
                                                    variant="light"
                                                >
                                                    {user.status}
                                                </Badge>
                                            </Group>
                                        </Table.Td>
                                        <Table.Td>
                                            <Text ff="monospace" size="xs">
                                                {user.keyId || '—'}
                                            </Text>
                                        </Table.Td>
                                        <Table.Td>
                                            <Text size="sm" style={{ whiteSpace: 'nowrap' }}>
                                                ↓ {formatBytes(user.reportedDownBytes)} / ↑{' '}
                                                {formatBytes(user.reportedUpBytes)}
                                            </Text>
                                        </Table.Td>
                                        <Table.Td>
                                            <Group gap="xs" justify="flex-end" wrap="nowrap">
                                                <Button
                                                    disabled={!user.key}
                                                    leftSection={<TbLink size={14} />}
                                                    onClick={() => setConfigsFor(user)}
                                                    size="xs"
                                                    variant="light"
                                                >
                                                    {t('olcrtc.page.configs')}
                                                </Button>
                                                <Tooltip label={t('olcrtc.page.rotate-key')}>
                                                    <ActionIcon
                                                        aria-label={t('olcrtc.page.rotate-key')}
                                                        color="orange"
                                                        loading={isUpdatingUser}
                                                        onClick={() => confirmRotate(user)}
                                                        variant="subtle"
                                                    >
                                                        <TbRefresh size={16} />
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
                {pages > 1 && (
                    <Group justify="center">
                        <Pagination
                            onChange={setPage}
                            size={isMobile ? 'sm' : 'md'}
                            total={pages}
                            value={page}
                        />
                    </Group>
                )}
            </Stack>
            {configsFor && (
                <OlcrtcUserConfigsModal onClose={() => setConfigsFor(null)} user={configsFor} />
            )}
        </Card>
    )
}
