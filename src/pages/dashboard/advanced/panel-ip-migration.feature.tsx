import { Alert, Badge, Button, Card, Checkbox, Group, SimpleGrid, Stack, Text, TextInput } from '@mantine/core'
import { useEffect, useState } from 'react'
import { TbRefresh } from 'react-icons/tb'
import { buildPanelIpMigrationPlan, formatMigrationTarget, migrationScope, parsePanelIpv4, type MigrationHealth, type MigrationNode, type MigrationTarget } from './panel-ip-migration.model'

type Label = (ru: string, en: string) => string
interface Props {
    nodes: MigrationNode[] | undefined
    fetching: boolean
    failed: boolean
    fetchedAt: number
    onRefresh: () => void
    language: string
}

function HealthBadge({ health, l }: { health: MigrationHealth; l: Label }) {
    const labels = {
        online: l('В сети', 'Online'), offline: l('Не в сети', 'Offline'),
        connecting: l('Подключается', 'Connecting'), disabled: l('Отключена', 'Disabled'),
        unknown: l('Неизвестно', 'Unknown')
    }
    return <Badge color={health === 'online' ? 'teal' : health === 'offline' ? 'red' : health === 'connecting' ? 'yellow' : 'gray'} variant="light">{labels[health]}</Badge>
}

function endpoint(target: MigrationTarget, l: Label) {
    const address = target.address || '—'
    const formatted = address.includes(':') && !address.startsWith('[') ? `[${address}]` : address
    return target.port === null ? `${address} · ${l('порт не задан','port not set')}` : `${formatted}:${target.port}`
}

export function PanelIpMigrationFeature({ nodes, fetching, failed, fetchedAt, onRefresh, language }: Props) {
    const l: Label = (ru, en) => language.startsWith('ru') ? ru : en
    const [oldInput, setOldInput] = useState('')
    const [newInput, setNewInput] = useState('')
    const [selected, setSelected] = useState<string[]>([])
    const [confirmed, setConfirmed] = useState<string[]>([])
    const plan = buildPanelIpMigrationPlan(oldInput, newInput, selected, failed ? undefined : nodes)
    const scope = migrationScope(plan)
    useEffect(() => { setConfirmed([]) }, [scope])
    const oldIp = parsePanelIpv4(oldInput)
    const newIp = parsePanelIpv4(newInput)
    const invalidIp = l('Введите один IPv4-адрес без маски или диапазона.', 'Enter one IPv4 address without a mask or range.')
    const reviewLabels = {
        proxy: l('Для ноды настроен прокси или иной путь управления. Реальный источник соединения может отличаться.', 'A proxy or alternate management path is configured. The actual connection source may differ.'),
        address: l('Нужна проверка адреса и семейства IP; нельзя предполагать прямой IPv4-путь.', 'Verify the address and IP family; a direct IPv4 path cannot be assumed.'),
        port: l('Порт управления не задан или недействителен; проверьте фактический порт перед любыми изменениями.', 'The management port is missing or invalid; verify the actual port before changes.'),
        disabled: l('Нода отключена в панели. Сначала отдельно подтвердите необходимость её переноса.', 'The node is disabled in the panel. Confirm separately whether it needs migration.')
    }
    const canSelect = !!nodes && !failed && !fetching
    const targetCount = plan.ok ? plan.targets.filter(target => target.review === null).length : 0
    const checkedCount = plan.ok ? plan.targets.filter(target => target.review === null && confirmed.includes(target.uuid)).length : 0

    return <Stack gap="sm">
        <Alert color="blue" variant="light" title={l('План переноса без изменений на серверах', 'Migration plan without server changes')}>
            {l('Мастер не меняет DNS, адреса нод или правила firewall. Он показывает зарегистрированные цели и составляет план для администратора. Указывайте фактические исходящие IPv4 старого и нового сервера панели, а не адрес домена или адрес из браузера.', 'This wizard does not change DNS, node addresses, or firewall rules. It shows registered targets and prepares an administrator-operated plan. Enter the actual outbound IPv4 addresses of the old and new panel servers, not a domain or browser address.')}
        </Alert>
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="xs">
            <TextInput label={l('Старый IPv4 панели', 'Old panel IPv4')} placeholder="192.0.2.10"
                value={oldInput} onChange={event => { setOldInput(event.currentTarget.value); setConfirmed([]) }}
                error={oldInput.length > 0 && !oldIp ? invalidIp : undefined} autoComplete="off" spellCheck={false} inputMode="decimal" maxLength={128}/>
            <TextInput label={l('Новый IPv4 панели', 'New panel IPv4')} placeholder="192.0.2.20"
                value={newInput} onChange={event => { setNewInput(event.currentTarget.value); setConfirmed([]) }}
                error={newInput.length > 0 && !newIp ? invalidIp : oldIp && newIp === oldIp ? l('Новый адрес должен отличаться.', 'The new address must be different.') : undefined}
                autoComplete="off" spellCheck={false} inputMode="decimal" maxLength={128}/>
        </SimpleGrid>
        <Group justify="space-between" wrap="wrap">
            <Text fw={600}>{l('Ноды и предварительная проверка', 'Nodes and preflight')}</Text>
            <Button size="xs" variant="light" loading={fetching} leftSection={<TbRefresh/>} onClick={onRefresh}>{l('Обновить статус нод', 'Refresh node status')}</Button>
        </Group>
        <Text size="xs" c="dimmed">{l('Статус получен через API открытой панели. Он отражает её известное состояние и не доказывает прямую доступность TCP с нового IP. Проверку с нового сервера выполняет администратор.', 'Status comes from the current panel API. It reflects that panel’s known state, not direct TCP reachability from the new IP. An administrator must verify from the new server.')}</Text>
        {!!fetchedAt && !failed && <Text size="xs" c="dimmed">{l('Ответ API получен:', 'API response received:')} {new Date(fetchedAt).toLocaleString(language)}</Text>}
        {failed && <Alert color="red">{l('Не удалось получить актуальный список нод. Обновите статус перед подготовкой плана.', 'Could not retrieve the current node list. Refresh before preparing the plan.')}</Alert>}
        {!failed && !nodes?.length && <Text size="sm" c="dimmed">{fetching ? l('Загрузка нод…','Loading nodes…') : l('Нет доступных нод.','No nodes available.')}</Text>}
        {nodes?.map(node => {
            const target = formatMigrationTarget(node)
            return <Card key={node.uuid} withBorder padding="sm">
                <Group justify="space-between" align="start" wrap="wrap">
                    <Checkbox label={target.name || l('Нода', 'Node')} checked={selected.includes(node.uuid)}
                        disabled={!canSelect} onChange={event => {
                            const checked = event.currentTarget.checked
                            setSelected(previous => checked ? [...previous.filter(uuid => uuid !== node.uuid), node.uuid] : previous.filter(uuid => uuid !== node.uuid))
                            setConfirmed([])
                        }}/>
                    <HealthBadge health={failed ? 'unknown' : target.health} l={l}/>
                </Group>
                <Text size="xs" c="dimmed" style={{ overflowWrap: 'anywhere' }}>{l('Цель управления:', 'Management target:')} {endpoint(target, l)}</Text>
            </Card>
        })}
        {!plan.ok && plan.error === 'selection' && selected.length > 0 &&
            <Alert color="orange">{l('Список выбранных нод изменился или недоступен. Перевыберите ноды после обновления.', 'Selected nodes changed or are unavailable. Reselect after refreshing.')}</Alert>}
        {!!selected.length && <Button variant="subtle" size="xs" onClick={() => { setSelected([]); setConfirmed([]) }}>{l('Снять выбор', 'Clear selection')}</Button>}
        {!plan.ok && <Text size="sm" c="dimmed">{l('Укажите два разных IPv4-адреса и выберите нужные ноды. Ничего не меняется автоматически.', 'Enter two different IPv4 addresses and select the needed nodes. Nothing changes automatically.')}</Text>}
        {plan.ok && <Stack gap="sm">
            <Alert color="yellow" title={l('Выполняется администратором вручную', 'Administrator performs changes manually')}>
                {l('Сохраните действующие правила и доступ к консоли каждого сервера. Не открывайте порт управления для всего интернета; добавляйте только новый адрес /32 и только существующий TCP-порт выбранной ноды. Не удаляйте старый доступ до проверки новых соединений.', 'Save the existing rules and console access for every server. Never open the management port to the entire internet; add only the new /32 and only the selected node’s existing TCP port. Keep the old access until new connections are verified.')}
            </Alert>
            <Text fw={600}>{l('План по выбранным нодам', 'Selected node plan')}</Text>
            {plan.targets.map(target => <Card key={target.uuid} withBorder padding="sm">
                <Stack gap="xs">
                    <Group justify="space-between" wrap="wrap"><Text fw={600}>{target.name || l('Нода','Node')}</Text><HealthBadge health={target.health} l={l}/></Group>
                    <Text size="sm" style={{ overflowWrap: 'anywhere' }}>{l('Цель:', 'Target:')} {endpoint(target, l)}</Text>
                    {target.review !== null ? <Alert color="orange">{reviewLabels[target.review]} {l('Не добавляйте правило по этому плану до отдельной проверки.', 'Do not add a rule from this plan until separately verified.')}</Alert> :
                        <>
                            <Text size="sm"><b>{l('Оставить:', 'Keep:')}</b> {plan.oldSource} · TCP {target.port}</Text>
                            <Text size="sm"><b>{l('Добавить:', 'Add:')}</b> {plan.newSource} · TCP {target.port}</Text>
                            <Text size="sm">{l('1. На этой ноде снимите копию текущих правил. Если входящий доступ ограничен, добавьте только указанный новый источник перед действующим запретом в установленном менеджере firewall. Сохраните все остальные правила, включая старое разрешение.', '1. On this node, back up current rules. If ingress is restricted, add only the indicated new source before the existing deny in the installed firewall manager. Keep all other rules including old access.')}</Text>
                            <Text size="sm">{l('2. С нового сервера панели подтвердите реальный исходящий IP, соединение TCP к указанной цели и затем штатное подключение ноды. Если используется домен ноды, отдельно проверьте её IPv4 и маршрут.', '2. From the new panel server, verify the actual outbound IP, the TCP connection to the stated target, then normal node connection. If the node uses a domain, separately verify its IPv4 address and path.')}</Text>
                            <Checkbox checked={confirmed.includes(target.uuid)} disabled={fetching}
                                label={l('Я проверил подключение этой ноды с нового сервера (ручная отметка)', 'I verified this node from the new server (manual confirmation)')}
                                onChange={event => {
                                    const checked = event.currentTarget.checked
                                    setConfirmed(previous => checked ? [...previous.filter(uuid => uuid !== target.uuid), target.uuid] : previous.filter(uuid => uuid !== target.uuid))
                                }}/>
                        </>}
                </Stack>
            </Card>)}
            <Text size="sm" fw={600}>{l('Ручные отметки:', 'Manual confirmations:')} {checkedCount}/{targetCount} · {l('Требуют отдельной проверки:', 'Need separate review:')} {plan.targets.length - targetCount}</Text>
            <Alert color="blue" title={l('Завершение, сохранение и откат', 'Finish, persistence and rollback')}>
                <Stack gap="xs">
                    <Text size="sm">{l('После проверки каждой ноды сохраните изменения штатным способом её текущего firewall и проверьте сохранённую конфигурацию. Не подменяйте менеджер firewall и не перезаписывайте чужие правила.', 'After verifying each node, persist changes using its current firewall manager and check the saved configuration. Do not replace the firewall manager or overwrite other rules.')}</Text>
                    <Text size="sm">{l('После переключения DNS откройте новую панель, обновите статусы и убедитесь, что все нужные ноды подключены. Только после этого администратор отдельно решает, нужно ли удалять старое разрешение.', 'After switching DNS, open the new panel, refresh status and confirm all needed nodes are connected. Only then should the administrator separately decide whether to remove old access.')}</Text>
                    <Text size="sm">{l('При сбое не продолжайте перенос: оставьте старый доступ, восстановите прежний маршрут или DNS и на конкретной ноде отмените только добавленное правило по сохранённой копии. Не очищайте firewall целиком. Эти отметки не меняют и не подтверждают изменения сервера автоматически.', 'If anything fails, stop migration: retain old access, restore the previous route or DNS and remove only the added rule on the affected node using the saved copy. Never flush the entire firewall. These checkmarks neither change nor automatically verify the server.')}</Text>
                </Stack>
            </Alert>
        </Stack>}
    </Stack>
}
