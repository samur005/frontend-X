import { Accordion, Alert, Button, Card, Group, Loader, Select, SimpleGrid, Stack, Text, ThemeIcon } from '@mantine/core'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TbArrowRight, TbCpu, TbNetwork, TbPlus, TbRoute, TbSettings, TbTerminal2, TbTools, TbWorld } from 'react-icons/tb'
import { Link } from 'react-router'

import { BridgeWizardFeature } from '@features/ui/dashboard/nodes/bridge-wizard/bridge-wizard.feature'
import { NodeInstallWizardFeature } from '@features/ui/dashboard/nodes/node-install-wizard/node-install-wizard.feature'
import { NodePluginsShortcutFeature } from '@features/ui/dashboard/nodes/node-plugin-shortcut'
import { SelfStealSitesFeature } from '@features/ui/dashboard/nodes/selfsteal-sites/selfsteal-sites.feature'
import { SshEnrollmentFeature } from '@features/ui/dashboard/nodes/ssh-enrollment/ssh-enrollment.feature'
import { WarpNativePanel } from '@features/ui/dashboard/nodes/warp-native/warp-native.feature'
import { SubscriptionAdvancedFeature } from '@features/ui/dashboard/subscription-advanced/subscription-advanced.feature'
import { TunnelsFeature } from '@features/ui/dashboard/tunnels/tunnels.feature'
import { showModal } from '@shared/_modals/show-modal'
import { useGetNode, useGetNodes } from '@shared/api/hooks'
import { ROUTES } from '@shared/constants'
import { Page, PageHeaderShared } from '@shared/ui'
import { ClientAutoBalancerWidget } from '@widgets/dashboard/node-extensions/client-auto-balancer.widget'

import { getMaintenanceText } from '../maintenance/maintenance.locales'
import { maintenanceDestinations, selectedNodeUuid, subscriptionDestinations } from './advanced.model'
import { PanelIpMigrationFeature } from './panel-ip-migration.feature'

export function AdvancedPage() {
    const { t, i18n } = useTranslation()
    const language = i18n.resolvedLanguage ?? i18n.language
    const l = (ru: string, en: string) => language.startsWith('ru') ? ru : en
    const mt = getMaintenanceText(language)
    const [selected, setSelected] = useState<string | null>(null)
    const [bridgeOpen, setBridgeOpen] = useState(false)
    const nodes = useGetNodes()
    const uuid = selectedNodeUuid(nodes.data, selected)
    // Fetch full node details for existing node actions, not a partial list object.
    // The disabled query must never run with an invalid route.
    const details = useGetNode({
        route: { uuid: uuid ?? '00000000-0000-0000-0000-000000000000' },
        rQueryParams: { enabled: !!uuid }
    })
    const node = uuid && details.data?.uuid === uuid ? details.data : undefined
    const subscriptionLabels = {
        settings: l('Настройки подписки и лимиты устройств', 'Subscription settings and device limits'),
        rules: l('Правила ответов клиентам', 'Client response rules'),
        templates: l('JSON и шаблоны подписок', 'JSON and subscription templates'),
        page: l('Страница подписки', 'Subscription page')
    }

    return (
        <Page title={t('constants.advanced-tools')}>
            <PageHeaderShared title={t('constants.advanced-tools')}
                description={l('Все новые инструменты Remnawave X в одном месте. Существующие разделы сохраняются.', 'All Remnawave X tools in one place. Existing sections remain available.')}
                icon={<TbTools size={24} />} />
            <Accordion variant="separated" radius="md" order={3} defaultValue={null} keepMounted keepMountedMode="display-none"
                styles={{ control: { minHeight: 56, paddingBlock: 12 }, label: { fontWeight: 600, overflowWrap: 'anywhere' } }}>
                <Accordion.Item value="nodes">
                    <Accordion.Control icon={<ThemeIcon variant="light"><TbCpu size={20} /></ThemeIcon>}>{l('Ноды и расширения', 'Nodes and extensions')}</Accordion.Control>
                    <Accordion.Panel>
                        <Stack gap="sm">
                            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
                                <Button variant="light" leftSection={<TbPlus size={18}/>} onClick={() => showModal('nodes_createNodeModal')}>{l('Добавить ноду', 'Add node')}</Button>
                                <Button leftSection={<TbTerminal2 size={18}/>} variant="light" onClick={() => showModal('nodes_nodeSshTerminal', {})}>{l('SSH-терминал', 'SSH terminal')}</Button>
                            </SimpleGrid>
                            {nodes.isError && <Alert color="red">{l('Не удалось загрузить список нод.', 'Could not load nodes.')}</Alert>}
                            <Select searchable clearable label={l('Нода для настройки', 'Node to configure')}
                                placeholder={l('Выберите ноду', 'Select a node')}
                                data={(nodes.data ?? []).map(n => ({ value: n.uuid, label: n.name }))}
                                value={uuid} onChange={setSelected} disabled={nodes.isPending || nodes.isError}
                                nothingFoundMessage={l('Ноды не найдены', 'No nodes found')} />
                            {uuid && details.isPending && <Loader size="sm" />}
                            {uuid && details.isError && <Alert color="red">{l('Не удалось получить данные выбранной ноды.', 'Could not load the selected node.')}</Alert>}
                            {!uuid && <Text c="dimmed" size="sm">{l('Выберите ноду для настройки сайта, плагинов, SSH и установки.', 'Select a node to configure the site, plugins, SSH and installation.')}</Text>}
                            {node && <Stack key={node.uuid} gap="sm">
                                <Card withBorder padding="sm">
                                    <Group justify="space-between" wrap="wrap">
                                        <Text fw={600}>{l('Сайт-заглушка (SelfSteal)', 'SelfSteal site')}</Text>
                                        <SelfStealSitesFeature node={node} buttonLabel />
                                    </Group>
                                </Card>
                                <Card withBorder padding="sm">
                                    <Stack gap="xs"><Text fw={600}>{l('Плагины ноды', 'Node plugins')}</Text><NodePluginsShortcutFeature node={node}/></Stack>
                                </Card>
                                <Card withBorder padding="sm">
                                    <Stack gap="xs">
                                        <Text fw={600}>{l('SSH-доступ и установка ноды', 'SSH access and node installation')}</Text>
                                        <SshEnrollmentFeature nodeUuid={node.uuid} nodeName={node.name}/>
                                        <Button variant="light" leftSection={<TbTerminal2 size={18}/>} onClick={() => showModal('nodes_nodeSshTerminal', {node})}>{l('Терминал выбранной ноды', 'Selected node terminal')}</Button>
                                        <NodeInstallWizardFeature nodeUuid={node.uuid}/>
                                    </Stack>
                                </Card>
                            </Stack>}
                        </Stack>
                    </Accordion.Panel>
                </Accordion.Item>
                <Accordion.Item value="panel-ip-migration">
                    <Accordion.Control icon={<ThemeIcon variant="light"><TbNetwork size={20}/></ThemeIcon>}>{l('Смена IP панели', 'Panel IP migration')}</Accordion.Control>
                    <Accordion.Panel>
                        <PanelIpMigrationFeature
                            nodes={nodes.data?.map(n => ({
                                uuid: n.uuid, name: n.name, address: n.address, port: n.port,
                                isConnected: n.isConnected, isConnecting: n.isConnecting, isDisabled: n.isDisabled,
                                hasProxy: Boolean(n.proxyUrl)
                            }))}
                            fetching={nodes.isFetching}
                            failed={nodes.isError}
                            fetchedAt={nodes.dataUpdatedAt}
                            onRefresh={() => { void nodes.refetch() }}
                            language={language}/>
                    </Accordion.Panel>
                </Accordion.Item>
                <Accordion.Item value="tunnels">
                    <Accordion.Control icon={<ThemeIcon variant="light"><TbRoute size={20}/></ThemeIcon>}>{l('Туннели и каскады', 'Tunnels and cascades')}</Accordion.Control>
                    <Accordion.Panel>
                        <Stack gap="sm">
                            <Button leftSection={<TbRoute size={18}/>} variant="light" onClick={() => setBridgeOpen(true)}>{l('Серверный мост', 'Server bridge')}</Button>
                            <TunnelsFeature />
                        </Stack>
                    </Accordion.Panel>
                </Accordion.Item>
                <Accordion.Item value="subscriptions">
                    <Accordion.Control icon={<ThemeIcon variant="light"><TbNetwork size={20}/></ThemeIcon>}>{l('Подписки и балансировщик', 'Subscriptions and load balancing')}</Accordion.Control>
                    <Accordion.Panel>
                        <Stack gap="sm">
                            <ClientAutoBalancerWidget global />
                            <SubscriptionAdvancedFeature />
                            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
                                {subscriptionDestinations.map(item => (
                                    <Button key={item.key} variant="light" component={Link} to={item.href}
                                        justify="space-between" rightSection={<TbArrowRight size={16}/>}
                                        styles={{ root: { minHeight: 36, height: 'auto', paddingBlock: 8 }, label: { whiteSpace: 'normal', textAlign: 'left' } }}>
                                        <Text component="span" size="sm">{subscriptionLabels[item.key]}</Text>
                                    </Button>
                                ))}
                            </SimpleGrid>
                        </Stack>
                    </Accordion.Panel>
                </Accordion.Item>
                <Accordion.Item value="maintenance">
                    <Accordion.Control icon={<ThemeIcon variant="light"><TbSettings size={20}/></ThemeIcon>}>{l('Обслуживание и автоматизация', 'Maintenance and automation')}</Accordion.Control>
                    <Accordion.Panel>
                        <Stack gap="sm">
                            <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="sm">
                                {maintenanceDestinations.map(item => (
                                    <Button key={item.section} variant="light" component={Link} to={item.href}
                                        justify="space-between" rightSection={<TbArrowRight size={16}/>}
                                        styles={{ root: { minHeight: 36, height: 'auto', paddingBlock: 8 }, label: { whiteSpace: 'normal', textAlign: 'left' } }}>
                                        <Text component="span" size="sm">{mt(item.section)}</Text>
                                    </Button>
                                ))}
                            </SimpleGrid>
                        </Stack>
                    </Accordion.Panel>
                </Accordion.Item>
                <Accordion.Item value="network">
                    <Accordion.Control icon={<ThemeIcon variant="light"><TbWorld size={20}/></ThemeIcon>}>{l('Конфигурации сети', 'Network configuration')}</Accordion.Control>
                    <Accordion.Panel>
                        <Stack gap="sm">
                            <Text fw={600}>WARP Native</Text>
                            <Select searchable clearable label={l('Нода для WARP Native', 'Node for WARP Native')}
                                placeholder={l('Выберите ноду', 'Select a node')}
                                data={(nodes.data ?? []).map(n => ({ value: n.uuid, label: `${n.name} · ${n.isDisabled ? l('Отключена', 'Disabled') : n.isConnected ? l('В сети', 'Online') : l('Не в сети', 'Offline')}` }))}
                                value={uuid} onChange={setSelected} disabled={nodes.isPending || nodes.isError}
                                nothingFoundMessage={l('Ноды не найдены', 'No nodes found')} />
                            {nodes.isError && <Alert color="red">{l('Не удалось загрузить список нод.', 'Could not load nodes.')}</Alert>}
                            {uuid && details.isPending && <Loader size="sm" />}
                            {uuid && details.isError && <Alert color="red">{l('Не удалось получить данные выбранной ноды.', 'Could not load the selected node.')}</Alert>}
                            {node && <WarpNativePanel key={node.uuid} nodeUuid={node.uuid} nodeName={node.name}/>}
                            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
                                <Button component={Link} to={ROUTES.DASHBOARD.MANAGEMENT.CONFIG_PROFILES} variant="light">{l('Профили и инбаунды', 'Profiles and inbounds')}</Button>
                                <Button component={Link} to={ROUTES.DASHBOARD.MANAGEMENT.HOSTS} variant="light">{l('Хосты', 'Hosts')}</Button>
                                <Button component={Link} to={ROUTES.DASHBOARD.MANAGEMENT.QWDTT} variant="light">qWDTT</Button>
                                <Button component={Link} to={ROUTES.DASHBOARD.MANAGEMENT.NODE_PLUGINS.ROOT} variant="light">{l('Управление плагинами', 'Manage plugins')}</Button>
                            </SimpleGrid>
                        </Stack>
                    </Accordion.Panel>
                </Accordion.Item>
            </Accordion>
            <BridgeWizardFeature nodes={nodes.data} opened={bridgeOpen} onClose={() => setBridgeOpen(false)}/>
        </Page>
    )
}
