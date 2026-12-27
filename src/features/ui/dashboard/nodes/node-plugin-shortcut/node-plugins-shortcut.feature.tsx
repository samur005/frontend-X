import { Alert, Badge, Button, Group, Loader, Paper, ScrollArea, Stack, Text } from '@mantine/core'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import { GetNodeCommand } from '@remnawave/backend-contract'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TbExternalLink, TbPackage, TbRefresh } from 'react-icons/tb'
import { generatePath } from 'react-router'

import { queryClient } from '@shared/api'
import {
    QueryKeys,
    useGetNodePlugin,
    useGetNodes,
    useSyncNodePlugin,
    useUpdateNodePlugin
} from '@shared/api/hooks'
import { ROUTES } from '@shared/constants'

import {
    canEnablePluginSection,
    getAssignedNodes,
    getPluginSection,
    isEditablePluginConfig,
    pluginSectionKeys,
    PluginSectionKey,
    samePluginConfig,
    setPluginSectionEnabled
} from './plugin-sections'

interface Props {
    node: GetNodeCommand.Response['response']
}

const descriptions = {
    torrentBlocker: {
        name: 'Torrent Blocker',
        ru: 'Блокировка торрент-трафика',
        en: 'Block torrent traffic'
    },
    ingressFilter: {
        name: 'Ingress Filter',
        ru: 'Фильтр входящих IP-адресов',
        en: 'Incoming IP filter'
    },
    egressFilter: {
        name: 'Egress Filter',
        ru: 'Фильтр исходящих IP-адресов и портов',
        en: 'Outgoing IP and port filter'
    }
}

/** Operates exclusively on the already-assigned node plugin using the normal profile API.
 * Saving does not sync. All shared-profile consumers are previewed and rechecked before either action.
 */
export function NodePluginsShortcutFeature({ node }: Props) {
    const { i18n } = useTranslation()
    const ru = (i18n.resolvedLanguage ?? i18n.language).startsWith('ru')
    const tx = (russian: string, english: string) => (ru ? russian : english)
    const uuid = node.activePluginUuid
    const pluginQuery = useGetNodePlugin({
        route: { uuid: uuid ?? node.uuid },
        rQueryParams: { enabled: !!uuid }
    })
    const nodesQuery = useGetNodes({ rQueryParams: { enabled: !!uuid } })
    const plugin = pluginQuery.data
    const assigned = uuid && nodesQuery.data ? getAssignedNodes(nodesQuery.data, uuid) : []
    const [busy, setBusy] = useState(false)
    const busyRef = useRef(false)
    const { mutateAsync: savePlugin } = useUpdateNodePlugin()
    const { mutateAsync: syncPlugin } = useSyncNodePlugin()

    const showError = (error: unknown) =>
        notifications.show({
            color: 'red',
            title: tx('Плагины ноды', 'Node plugins'),
            message:
                error instanceof Error
                    ? error.message
                    : tx('Не удалось выполнить операцию', 'Operation failed')
        })

    const launch = (section?: PluginSectionKey, nextEnabled?: boolean) => {
        if (
            !uuid ||
            !plugin ||
            !nodesQuery.data ||
            busyRef.current ||
            !assigned.some((n) => n.uuid === node.uuid)
        )
            return
        const originalConfig = plugin.pluginConfig
        const scope = assigned
        let nextConfig: unknown
        try {
            nextConfig = section
                ? setPluginSectionEnabled(originalConfig, section, !!nextEnabled)
                : undefined
        } catch (error) {
            showError(error)
            return
        }

        modals.openConfirmModal({
            centered: true,
            title: section
                ? nextEnabled
                    ? tx(
                          `Включить ${descriptions[section].name}?`,
                          `Enable ${descriptions[section].name}?`
                      )
                    : tx(
                          `Выключить ${descriptions[section].name}?`,
                          `Disable ${descriptions[section].name}?`
                      )
                : tx('Синхронизировать плагин?', 'Sync plugin?'),
            labels: {
                confirm: section ? tx('Сохранить', 'Save') : tx('Синхронизировать', 'Sync'),
                cancel: tx('Отмена', 'Cancel')
            },
            children: (
                <Stack gap="xs">
                    <Text size="sm">
                        {section
                            ? tx(
                                  'Изменится общий профиль. Сохранение не запускает синхронизацию, но новый профиль будет использован при последующих запусках/синхронизациях.',
                                  'The shared profile will change. Saving does not start synchronization, but subsequent launches/syncs will use the new profile.'
                              )
                            : tx(
                                  'В очередь синхронизации будут поставлены все ноды с этим профилем. Это не подтверждает применение на каждой ноде.',
                                  'Synchronization will be queued for all nodes using this profile. This does not confirm application on each node.'
                              )}
                    </Text>
                    {section === 'torrentBlocker' &&
                        nextEnabled &&
                        !getPluginSection(originalConfig, section) && (
                            <Text size="sm">
                                {tx(
                                    'Новый блокировщик: длительность блокировки 3600 секунд, без исключений.',
                                    'New blocker: 3600-second block duration, no exceptions.'
                                )}
                            </Text>
                        )}
                    <Text fw={600} size="sm">
                        {plugin.name} · {tx('Ноды', 'Nodes')}: {scope.length}
                    </Text>
                    <ScrollArea.Autosize mah={180} offsetScrollbars>
                        {scope.map(({ name, uuid: id }) => (
                            <Text key={id} size="xs">
                                {name} · {id === node.uuid ? tx('эта нода', 'this node') : id}
                            </Text>
                        ))}
                    </ScrollArea.Autosize>
                </Stack>
            ),
            onConfirm: async () => {
                if (busyRef.current) return
                busyRef.current = true
                setBusy(true)
                try {
                    const [freshPlugin, freshNodes] = await Promise.all([
                        pluginQuery.refetch(),
                        nodesQuery.refetch()
                    ])
                    if (
                        !freshPlugin.isSuccess ||
                        !freshNodes.isSuccess ||
                        freshPlugin.data?.uuid !== uuid ||
                        !freshNodes.data ||
                        !samePluginConfig(freshPlugin.data.pluginConfig, originalConfig) ||
                        !samePluginConfig(getAssignedNodes(freshNodes.data, uuid), scope)
                    ) {
                        throw new Error(
                            tx(
                                'Профиль или список нод изменился. Проверьте обновлённые данные и повторите действие.',
                                'The profile or node list changed. Review the refreshed data and retry.'
                            )
                        )
                    }

                    if (section) {
                        const updated = await savePlugin({
                            variables: { uuid, pluginConfig: nextConfig }
                        })
                        queryClient.setQueryData(
                            QueryKeys.nodePlugins.getNodePlugin({ uuid }).queryKey,
                            updated
                        )
                        await queryClient.invalidateQueries({
                            queryKey: QueryKeys.nodePlugins.getNodePlugins.queryKey
                        })
                    } else {
                        await syncPlugin({ variables: { uuid } })
                    }
                } catch (error) {
                    showError(error)
                } finally {
                    busyRef.current = false
                    setBusy(false)
                }
            }
        })
    }

    const profileHref = uuid
        ? generatePath(ROUTES.DASHBOARD.MANAGEMENT.NODE_PLUGINS.NODE_PLUGIN_BY_UUID, { uuid })
        : ROUTES.DASHBOARD.MANAGEMENT.NODE_PLUGINS.ROOT
    const isReady =
        !!plugin &&
        !pluginQuery.isError &&
        !nodesQuery.isError &&
        assigned.some((n) => n.uuid === node.uuid)
    const editable = isReady && isEditablePluginConfig(plugin.pluginConfig)

    return (
        <Stack gap="xs">
            <Group gap="xs" justify="space-between">
                <Group gap="xs">
                    <TbPackage size={18} />
                    <Text fw={600} size="sm">
                        {tx('Плагины ноды', 'Node plugins')}
                    </Text>
                </Group>
                <Button
                    component="a"
                    href={profileHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    size="compact-xs"
                    rightSection={<TbExternalLink size={14} />}
                    variant="light"
                >
                    {uuid
                        ? tx('Редактор профиля', 'Profile editor')
                        : tx('Все плагины', 'All plugins')}
                </Button>
            </Group>
            {!uuid ? (
                <Text c="dimmed" size="xs">
                    {tx(
                        'Профиль не назначен. Выберите плагин в основных настройках ноды и сохраните настройки.',
                        'No profile assigned. Select a plugin in the main node settings and save.'
                    )}
                </Text>
            ) : pluginQuery.isLoading || nodesQuery.isLoading ? (
                <Loader size="sm" />
            ) : !isReady ? (
                <Alert color="orange" variant="light">
                    {tx(
                        'Не удалось подтвердить профиль или область воздействия. Обновите данные ноды.',
                        'Could not verify the plugin or scope. Refresh node information.'
                    )}
                </Alert>
            ) : (
                <>
                    <Text size="xs" c="dimmed">
                        {plugin.name} ·{' '}
                        {tx(
                            `Назначен ${assigned.length} нодам`,
                            `Assigned to ${assigned.length} nodes`
                        )}
                    </Text>
                    {assigned.length > 1 && (
                        <Alert color="orange" variant="light">
                            {tx(
                                'Общий профиль: изменения затронут не только эту ноду.',
                                'Shared profile: changes affect more than this node.'
                            )}
                        </Alert>
                    )}
                    {!editable && (
                        <Text size="xs" c="yellow">
                            {tx(
                                'Для этого конфига используйте штатный редактор.',
                                'Use the full editor for this configuration.'
                            )}
                        </Text>
                    )}
                    {pluginSectionKeys.map((key) => {
                        const section = getPluginSection(plugin.pluginConfig, key)
                        const enabled = section?.enabled === true
                        const canEnable = canEnablePluginSection(plugin.pluginConfig, key)
                        return (
                            <Paper key={key} withBorder p="xs">
                                <Stack gap={4}>
                                    <Group justify="space-between" gap="xs">
                                        <Text size="sm" fw={500}>
                                            {descriptions[key].name}
                                        </Text>
                                        <Badge color={enabled ? 'teal' : 'gray'} variant="light">
                                            {enabled
                                                ? tx('Включён', 'Enabled')
                                                : section
                                                  ? tx('Выключен', 'Disabled')
                                                  : tx('Не настроен', 'Not configured')}
                                        </Badge>
                                    </Group>
                                    <Text c="dimmed" size="xs">
                                        {ru ? descriptions[key].ru : descriptions[key].en}
                                    </Text>
                                    {section &&
                                        key === 'torrentBlocker' &&
                                        typeof section.blockDuration === 'number' && (
                                            <Text size="xs" c="dimmed">
                                                {tx('Блокировка', 'Block duration')}:{' '}
                                                {section.blockDuration} {tx('сек.', 'sec.')}
                                            </Text>
                                        )}
                                    {section && key !== 'torrentBlocker' && (
                                        <Text size="xs" c="dimmed">
                                            {tx('IP-правила', 'IP rules')}:{' '}
                                            {Array.isArray(section.blockedIps)
                                                ? section.blockedIps.length
                                                : 0}
                                            {key === 'egressFilter' &&
                                                ` · ${tx('Порты', 'Ports')}: ${Array.isArray(section.blockedPorts) ? section.blockedPorts.length : 0}`}
                                        </Text>
                                    )}
                                    {!enabled && !canEnable && (
                                        <Text size="xs" c="dimmed">
                                            {tx(
                                                'Добавьте правила в редакторе перед включением.',
                                                'Add rules in the editor before enabling.'
                                            )}
                                        </Text>
                                    )}
                                    <Button
                                        type="button"
                                        disabled={!editable || busy || (!enabled && !canEnable)}
                                        color={enabled ? 'gray' : 'teal'}
                                        size="compact-sm"
                                        variant="light"
                                        onClick={() => launch(key, !enabled)}
                                    >
                                        {enabled
                                            ? tx('Выключить', 'Disable')
                                            : tx('Включить', 'Enable')}
                                    </Button>
                                </Stack>
                            </Paper>
                        )
                    })}
                    <Button
                        type="button"
                        disabled={busy}
                        leftSection={<TbRefresh size={16} />}
                        variant="light"
                        onClick={() => launch()}
                    >
                        {tx('Синхронизировать на назначенных нодах', 'Sync to assigned nodes')}
                    </Button>
                    <Button
                        component="a"
                        href={ROUTES.DASHBOARD.TOOLS.TORRENT_BLOCKER_REPORTS}
                        rel="noopener noreferrer"
                        target="_blank"
                        variant="subtle"
                        size="compact-sm"
                    >
                        {tx('Отчёты Torrent Blocker', 'Torrent Blocker reports')}
                    </Button>
                </>
            )}
        </Stack>
    )
}
