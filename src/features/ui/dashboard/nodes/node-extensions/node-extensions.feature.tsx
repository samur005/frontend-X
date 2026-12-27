import { ActionIcon, Button, Card, Group, Modal, Stack, Text, Tooltip } from '@mantine/core'
import type { GetNodeCommand } from '@remnawave/backend-contract'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TbPuzzle, TbTerminal2, TbRoute } from 'react-icons/tb'

import { showModal } from '@shared/_modals/show-modal'
import { useGetNodes } from '@shared/api/hooks'
import { ClientAutoBalancerWidget } from '@widgets/dashboard/node-extensions/client-auto-balancer.widget'
import { BridgeWizardFeature } from '../bridge-wizard/bridge-wizard.feature'
import { NodePluginsShortcutFeature } from '../node-plugin-shortcut'
import { SelfStealSitesFeature } from '../selfsteal-sites/selfsteal-sites.feature'
import { SshEnrollmentFeature } from '../ssh-enrollment/ssh-enrollment.feature'

interface IProps { node: GetNodeCommand.Response['response'] }

export const NodeExtensionsFeature = ({node}:IProps) => {
    const {i18n}=useTranslation()
    const ru=i18n.language.startsWith('ru')
    const l=(r:string,e:string)=>ru?r:e
    const [opened,setOpened]=useState(false)
    const [bridgeOpen,setBridgeOpen]=useState(false)
    const { data: nodes }=useGetNodes({rQueryParams:{enabled:opened||bridgeOpen}})
    return <>
        <Tooltip label={l('Расширения ноды','Node extensions')}>
            <ActionIcon aria-label={l('Расширения ноды','Node extensions')} size="lg" variant="soft" color="teal" onClick={()=>setOpened(true)}><TbPuzzle size={22}/></ActionIcon>
        </Tooltip>
        <Modal opened={opened} onClose={()=>setOpened(false)} title={l('Расширения ноды','Node extensions')+' · '+node.name} centered size="md">
            <Stack gap="sm">
                <Card withBorder padding="sm">
                    <Group justify="space-between"><Stack gap={3}><Text fw={600}>{l('1. Сайт-заглушка','1. SelfSteal site')}</Text><Text c="dimmed" size="xs">{l('Каталог, свой сайт, откат','Catalog, custom site, rollback')}</Text></Stack><SelfStealSitesFeature node={node}/></Group>
                </Card>
                <Card withBorder padding="sm">
                    <Group justify="space-between"><Stack gap={3}><Text fw={600}>{l('2. Плагины ноды','2. Node plugins')}</Text><Text c="dimmed" size="xs">{l('Торренты и фильтры','Torrents and filters')}</Text></Stack><NodePluginsShortcutFeature node={node}/></Group>
                </Card>
                <Card withBorder padding="sm">
                    <Stack gap="sm"><Text fw={600}>{l('3. SSH-доступ','3. SSH access')}</Text>
                        <SshEnrollmentFeature nodeUuid={node.uuid} nodeName={node.name}/>
                        <Button variant="light" leftSection={<TbTerminal2 size={18}/>} onClick={()=>{setOpened(false);showModal('nodes_nodeSshTerminal',{node})}}>{l('Открыть терминал','Open terminal')}</Button></Stack>
                </Card>
                <Card withBorder padding="sm">
                    <Stack gap="sm"><Text fw={600}>{l('4. Серверный роутинг','4. Server routing')}</Text>
                        <Button variant="light" leftSection={<TbRoute size={18}/>} onClick={()=>{setBridgeOpen(true);setOpened(false)}}>{l('Настроить мост','Configure bridge')}</Button></Stack>
                </Card>
                <Card withBorder padding="sm">
                    <Stack gap="sm"><Text fw={600}>{l('5. Клиентский балансировщик','5. Client auto balancer')}</Text>
                        <Text size="xs" c="dimmed">{l('Глобальная настройка подписок, не одной ноды','Global subscription setting, not a single node')}</Text>
                        <ClientAutoBalancerWidget/>
                    </Stack>
                </Card>
            </Stack>
        </Modal>
        <BridgeWizardFeature nodes={nodes} opened={bridgeOpen} onClose={()=>setBridgeOpen(false)}/>
    </>
}
