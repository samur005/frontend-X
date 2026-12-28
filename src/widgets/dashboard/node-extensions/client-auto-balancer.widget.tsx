import {
    Alert, Badge, Button, Card, Group, Loader, Modal, MultiSelect, Radio, ScrollArea,
    Select, Stack, Switch, Text, TextInput, Textarea, Checkbox
} from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { notifications } from '@mantine/notifications'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { z } from 'zod'

import { instance } from '@shared/api'
import { useGetConfigProfiles, useGetHosts } from '@shared/api/hooks'
import { ROUTES } from '@shared/constants'

import {
    applyBalancerSettings, BALANCER_SETTINGS, DEFAULT_BALANCER_NAME, defaultSettings, incompatibleReason,
    isBalancerActive, previewBalancerHosts, readBalancerSettings, record, settingsFingerprint
} from './client-auto-balancer.model'
import type { AutoBalancerSettings, AutoBalancerStrategy, PreviewStatus } from './client-auto-balancer.model'
import { createBalancerTemplate, newTemplateName, newTemplateSchema } from './client-auto-balancer-template.model'
import { applyPreset, validatePresetInput } from './client-auto-balancer-presets.model'
import type { Preset, PresetInput } from './client-auto-balancer-presets.model'

const queryKey = ['client-auto-balancer-default-template']
const listQueryKey = ['client-auto-balancer-template-list']
const templateQueryKey = (uuid: string) => ['client-auto-balancer-template', uuid]
const listSchema = z.object({
    response: z.object({
        templates: z.array(z.object({ uuid: z.uuid(), name: z.string(), templateType: z.string() }))
    })
})
// The published frontend contract can predate our capability flags.
const templateSchema = z.object({
    response: z.object({
        uuid: z.uuid(),
        supportsClientAutoBalancer: z.boolean().optional(),
        supportsClientAutoBalancerSettings: z.boolean().optional(),
        templateJson: z.record(z.string(), z.unknown())
    })
})
type Template = z.infer<typeof templateSchema>['response']
const getXrayTemplates = async () => listSchema.parse(
    (await instance.get('/api/subscription-templates')).data
).response.templates.filter((item) => item.templateType === 'XRAY_JSON')

const getXrayTemplate = async (uuid: string) => templateSchema.parse(
    (await instance.get(`/api/subscription-templates/${uuid}`)).data
).response

async function getDefaultTemplate(): Promise<Template> {
    const template = (await getXrayTemplates()).find((item) => item.name === 'Default')
    if (!template) throw new Error('Шаблон XRAY_JSON Default не найден')
    return getXrayTemplate(template.uuid)
}
async function patchTemplate(template: Template, target: boolean, settings?: AutoBalancerSettings): Promise<Template> {
    const result = templateSchema.parse((await instance.patch('/api/subscription-templates', {
        uuid: template.uuid,
        templateJson: applyBalancerSettings(template.templateJson, target, settings)
    })).data).response
    if (result.supportsClientAutoBalancer !== true || isBalancerActive(result.templateJson) !== target ||
        (settings !== undefined && (result.supportsClientAutoBalancerSettings !== true ||
            JSON.stringify(readBalancerSettings(result.templateJson)) !== JSON.stringify(settings)))) {
        throw new Error('Панель не подтвердила настройку')
    }
    return result
}

const STRATEGIES = [
    { value: 'leastLoad', label: 'Стабильный (leastLoad)' },
    { value: 'leastPing', label: 'Минимальный пинг (leastPing)' },
    { value: 'roundRobin', label: 'По очереди (roundRobin)' },
    { value: 'random', label: 'Случайный (random)' }
]
const STATUS_LABELS: Record<PreviewStatus, string> = {
    eligible: 'В пуле', 'selected-out': 'Не выбран', excluded: 'Исключён вручную', hidden: 'Скрытый',
    disabled: 'Отключённый', 'no-inbound': 'Не Xray', 'excluded-format': 'Не для Xray JSON',
    clone: 'Служебный клон', '4g': '4G-хост', 'advanced-template': 'Расширенный шаблон',
    'unknown-template': 'Шаблон не проверен',
    'name-conflict': 'Совпадение имени'
}
const INCOMPATIBLE_LABEL: Record<string, string> = {
    injector: 'Шаблон содержит расширенный injector.',
    observatory: 'Шаблон содержит собственный observatory.',
    outbounds: 'В шаблоне уже используются зарезервированные теги proxy/балансировщика.',
    routing: 'В шаблоне есть безусловное правило маршрутизации, обходящее пул.',
    'routing-script': 'Шаблон использует скрипт маршрутизации; объединение с правилами автовыбора недоступно.'
}

function BalancerForm({ template, onSaved }: { template: Template; onSaved: () => void }) {
    const queryClient = useQueryClient()
    const parsed = BALANCER_SETTINGS.safeParse(record(template.templateJson.remnawave).autoBalancerSettings ?? {})
    const original = parsed.success ? parsed.data : {}
    const [active, setActive] = useState(isBalancerActive(template.templateJson))
    const [name, setName] = useState(original.name ?? defaultSettings.name)
    const [strategy, setStrategy] = useState<AutoBalancerStrategy>(original.strategy ?? defaultSettings.strategy)
    const [poolMode, setPoolMode] = useState(original.includeHostUuids ? 'selected' : 'all')
    const [selected, setSelected] = useState(original.includeHostUuids ?? [])
    const [excluded, setExcluded] = useState(original.excludeHostUuids ?? [])
    const settings = { name: name.trim(), strategy, ...(poolMode === 'selected' ? { includeHostUuids: selected } : {}), excludeHostUuids: excluded }
    const check = BALANCER_SETTINGS.safeParse(settings)

    const hostsQuery = useGetHosts()
    const profilesQuery = useGetConfigProfiles()
    const hosts = hostsQuery.data ?? []
    const overrideIds = [...new Set(hosts.map((host) => host.xrayJsonTemplateUuid).filter((uuid): uuid is string => !!uuid))].sort()
    const overrideQuery = useQuery({
        queryKey: ['client-auto-balancer-host-templates', overrideIds],
        enabled: hostsQuery.isSuccess && overrideIds.length > 0,
        queryFn: async () => {
            const advanced: string[] = []
            const unknown: string[] = []
            // Avoid an unbounded burst of requests when many hosts have overrides.
            for (let i = 0; i < overrideIds.length; i += 5) {
                await Promise.all(overrideIds.slice(i, i + 5).map(async (uuid) => {
                    try {
                        const t = await getXrayTemplate(uuid)
                        if (t.templateJson.remnawave) {
                            const keys = Object.keys(record(t.templateJson.remnawave))
                            if (keys.length === 0 || keys.some((key) => key !== 'autoBalancer' && key !== 'autoBalancerSettings')) {
                                advanced.push(uuid)
                            }
                        }
                    } catch { unknown.push(uuid) }
                }))
            }
            return { advanced, unknown }
        }
    })
    const inboundTags = new Map((profilesQuery.data?.configProfiles ?? []).flatMap((profile) =>
        profile.inbounds.map((inbound): [string, string] => [inbound.uuid, inbound.tag])))
    const advancedTemplates = new Set(overrideQuery.data?.advanced)
    const preview = previewBalancerHosts(hosts, inboundTags, advancedTemplates, settings,
        new Set(overrideQuery.data?.unknown))
    const pool = preview.filter((host) => host.status === 'eligible')
    const titleConflict = preview.some((host) => host.status === 'name-conflict')
    const options = preview.filter((host) => ['eligible', 'excluded', 'selected-out'].includes(host.status))
        .map((host) => ({ value: host.uuid, label: host.remark + ' · ' + host.uuid.slice(0, 8) }))
    // Preserve stored UUIDs which are now unavailable; user can remove them.
    const optionsMap = new Map(options.map((option) => [option.value, option]))
    for (const uuid of [...selected, ...excluded]) {
        if (!optionsMap.has(uuid)) {
            const host = preview.find((item) => item.uuid === uuid)
            optionsMap.set(uuid, { value: uuid, label: (host?.remark ?? 'Отсутствующий хост') + ' · ' + uuid.slice(0, 8) })
        }
    }
    const loading = hostsQuery.isPending || profilesQuery.isPending || (overrideIds.length > 0 && overrideQuery.isPending)
    const previewError = hostsQuery.isError || profilesQuery.isError || overrideQuery.isError
    const blocked = incompatibleReason(template.templateJson)
    const supported = template.supportsClientAutoBalancerSettings === true
    const canSave = supported && parsed.success && check.success &&
        (!active || (!blocked && !titleConflict && pool.length >= 2 && !loading && !previewError))
    const mutation = useMutation({
        mutationFn: async () => {
            if (!check.success || !canSave) throw new Error('invalid settings')
            const fresh = await getXrayTemplate(template.uuid)
            if (fresh.supportsClientAutoBalancerSettings !== true ||
                settingsFingerprint(fresh.templateJson) !== settingsFingerprint(template.templateJson)) {
                throw new Error('Настройка изменилась')
            }
            return patchTemplate(fresh, active, check.data)
        },
        onSuccess: async (result) => {
            queryClient.setQueryData(templateQueryKey(result.uuid), result)
            await queryClient.invalidateQueries({ queryKey })
            void queryClient.invalidateQueries({ queryKey: ['subscriptionTemplate'] })
            notifications.show({ message: active ? 'Настройка сохранена. Автовыбор появится в Xray JSON при наличии минимум двух доступных хостов.' : 'Настройки сохранены. Автовыбор выключен.', color: 'teal' })
            onSaved()
        },
        onError: () => {
            void queryClient.invalidateQueries({ queryKey: templateQueryKey(template.uuid) })
            void queryClient.invalidateQueries({ queryKey })
            notifications.show({ message: 'Не удалось сохранить. Откройте настройки заново и проверьте конфигурацию.', color: 'red' })
        }
    })

    return <Stack gap="sm">
        {!supported && <Alert color="yellow">Требуется новый backend-X для детальной настройки.</Alert>}
        {!parsed.success && <Alert color="red">Сохранённые параметры некорректны. Проверьте JSON шаблона.</Alert>}
        {blocked && <Alert color="yellow">{INCOMPATIBLE_LABEL[blocked]} Автоподбор для него недоступен.</Alert>}
        <Switch label="Добавить отдельный профиль в подписку" checked={active}
            onChange={(event) => setActive(event.currentTarget.checked)} disabled={!supported || !!blocked && !active || mutation.isPending} />
        <TextInput label="Название в подписке" maxLength={64} value={name}
            onChange={(event) => setName(event.currentTarget.value)}
            error={!name.trim() ? 'Укажите название' : titleConflict ? 'Такое имя уже существует среди обычных хостов' : undefined} />
        <Select label="Алгоритм" data={STRATEGIES} value={strategy} allowDeselect={false}
            onChange={(value) => { if (value) setStrategy(value as AutoBalancerStrategy) }}
            description="Проверка доступности происходит в Xray-клиенте." />
        <Radio.Group label="Участники пула" value={poolMode} onChange={setPoolMode}>
            <Stack gap="xs" mt="xs">
                <Radio value="all" label="Все подходящие, включая новые" />
                <Radio value="selected" label="Только выбранные хосты" />
            </Stack>
        </Radio.Group>
        {poolMode === 'selected' && <MultiSelect label="Хосты для автовыбора" placeholder="Выберите минимум два"
            data={[...optionsMap.values()]} value={selected} onChange={setSelected} searchable clearable maxValues={1000} />}
        <MultiSelect label="Исключить из автовыбора" placeholder="Необязательно" data={[...optionsMap.values()]}
            value={excluded} onChange={setExcluded} searchable clearable maxValues={1000}
            description="Эти хосты останутся обычными отдельными записями подписки." />
        <Card withBorder padding="sm">
            <Stack gap="xs">
                <Group justify="space-between"><Text fw={600}>Предпросмотр</Text><Badge color={active && pool.length >= 2 ? 'teal' : 'gray'}>{pool.length} в пуле</Badge></Group>
                {loading ? <Loader size="sm" /> : previewError ? <Alert color="red">Не удалось загрузить список хостов.</Alert> : <>
                    <Text fw={500}>{name.trim() || DEFAULT_BALANCER_NAME}</Text>
                    {titleConflict && <Alert color="yellow">Существует хост с таким названием или прежняя запись «Автовыбор сервера». Дублирование не допускается.</Alert>}
                    {pool.length < 2 && <Alert color="yellow">Для появления профиля нужно минимум два подходящих хоста.</Alert>}
                    {!!overrideQuery.data?.unknown.length && <Text c="dimmed" size="xs">Не удалось проверить некоторые переопределённые шаблоны. Эти хосты исключены из предварительного пула; их возможность участия будет проверена при выдаче.</Text>}
                    <ScrollArea.Autosize mah={240}>
                        <Stack gap={5}>
                            {preview.map((host) => <Group key={host.uuid} justify="space-between" wrap="nowrap" gap="xs">
                                <Text size="sm" truncate>{host.remark}</Text>
                                <Badge size="sm" color={host.status === 'eligible' ? 'teal' : 'gray'} variant="light">{STATUS_LABELS[host.status]}</Badge>
                            </Group>)}
                        </Stack>
                    </ScrollArea.Autosize>
                    <Text c="dimmed" size="xs">Это глобальный предварительный список. У каждого пользователя попадут только доступные ему хосты; окончательное имя, шаблон и совместимость проверяются при выдаче.</Text>
                </>}
            </Stack>
        </Card>
        <Text size="xs" c="dimmed">Скрытые, отключённые, 4G-хосты и неподходящие протоколы исключаются автоматически. Остальные записи подписки сохраняются.</Text>
        <Button onClick={() => mutation.mutate()} loading={mutation.isPending} disabled={!canSave}>
            {active ? 'Сохранить и добавить в подписку' : 'Сохранить настройки'}
        </Button>
    </Stack>
}

const PRESET_OPTIONS = [
    { value:'stable', label:'Стабильный (leastLoad)' },
    { value:'ping', label:'Минимальный пинг (leastPing)' },
    { value:'roundRobin', label:'По очереди (roundRobin)' },
    { value:'ru', label:'Россия напрямую' },
    { value:'full', label:'Полный VPN' },
    { value:'manual', label:'Ручной' }
]
const PRESET_DESCRIPTIONS: Record<Preset,string> = {
    stable:'leastLoad. DNS и маршрутизация основы сохраняются.',
    ping:'leastPing. DNS и маршрутизация основы сохраняются.',
    roundRobin:'roundRobin. DNS и маршрутизация основы сохраняются.',
    ru:'leastLoad. Локальная сеть, российские домены и geoip:ru напрямую, остальное через VPN. Старые правила заменяются; DNS сохраняется. Требуются актуальные geosite/geoip на клиенте.',
    full:'leastLoad. Только локальная сеть напрямую (плюс указанный белый список); остальное через VPN. Старые правила заменяются, DNS сохраняется.',
    manual:'Настройте алгоритм, пул, DNS и правила. Пустой JSON сохраняет соответствующие настройки основы.'
}
function BalancerSettingsModal({ onClose }: { onClose: () => void }) {
    const queryClient = useQueryClient()
    const [creating, setCreating] = useState(false)
    const [newName, setNewName] = useState('')
    const [base, setBase] = useState<string | null>(null)
    const [copyWarning, setCopyWarning] = useState(false)
    const [preset, setPreset] = useState<Preset>('stable')
    const [presetStrategy, setPresetStrategy] = useState<AutoBalancerStrategy>('leastLoad')
    const [presetPool, setPresetPool] = useState<'all' | 'selected'>('all')
    const [presetHosts, setPresetHosts] = useState<string[]>([])
    const [presetDns, setPresetDns] = useState('')
    const [presetRules, setPresetRules] = useState('')
    const [whitelist, setWhitelist] = useState('')
    const [inheritDirect, setInheritDirect] = useState(false)
    const hostsQuery = useGetHosts()
    const profilesQuery = useGetConfigProfiles()
    const hostOptions = previewBalancerHosts(hostsQuery.data ?? [], new Map((profilesQuery.data?.configProfiles ?? []).flatMap((profile) =>
        profile.inbounds.map((inbound): [string,string] => [inbound.uuid,inbound.tag]))), new Set(), {})
        .filter((host)=>host.status==='eligible').map((host)=>({value:host.uuid,label:host.remark + ' · ' + host.uuid.slice(0,8)}))
    const replaceRules = preset === 'ru' || preset === 'full' || (preset === 'manual' && !!presetRules.trim())
    const presetInput: PresetInput = {
        preset, settings: { name: DEFAULT_BALANCER_NAME, strategy:presetStrategy,
            ...(preset === 'manual' && presetPool === 'selected' ? {includeHostUuids:presetHosts} : {}) },
        whitelist, inheritDirect:replaceRules && inheritDirect, dns:presetDns, rules:presetRules
    }
    let presetError: string | null = null
    try {
        if (preset === 'manual' && presetPool === 'selected' && presetHosts.length < 2) throw Error('Выберите минимум два хоста')
        validatePresetInput(presetInput)
    } catch (error) { presetError = error instanceof Error ? error.message : 'Проверьте параметры заготовки' }
    const templates = useQuery({ queryKey: listQueryKey, queryFn: getXrayTemplates })
    const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null)
    const uuid = selectedTemplate ?? templates.data?.find((item) => item.name === 'Default')?.uuid ?? ''
    const template = useQuery({
        queryKey: templateQueryKey(uuid),
        queryFn: () => getXrayTemplate(uuid),
        enabled: !!uuid
    })
    const list = templates.data ?? []
    const options = list.map((item) => ({ value: item.uuid, label: item.name }))
    const nameCheck = newTemplateName.safeParse(newName)
    const nameError = !nameCheck.success ? nameCheck.error.issues[0]?.message :
        list.some((item) => item.name === nameCheck.data) ? 'Шаблон с таким именем уже существует' : null
    const create = useMutation({
        mutationFn: () => createBalancerTemplate(newName, base, {
            read: async (id) => (await getXrayTemplate(id)).templateJson,
            create: async (name) => newTemplateSchema.parse((await instance.post('/api/subscription-templates', {
                name, templateType: 'XRAY_JSON'
            })).data).response,
            copy: async (id, content) => {
                const result = templateSchema.parse((await instance.patch('/api/subscription-templates', {
                    uuid: id, templateJson: content
                })).data).response
                if (result.uuid !== id || !isBalancerActive(result.templateJson) ||
                    JSON.stringify(readBalancerSettings(result.templateJson)) !== JSON.stringify(readBalancerSettings(content))) {
                    throw new Error('Панель не подтвердила сохранение заготовки')
                }
            }
        }, (content) => applyPreset(content,presetInput)),
        retry: false,
        onSuccess: ({ template: created, copyFailed }) => {
            queryClient.setQueryData<typeof list>(listQueryKey, (previous) => [
                ...(previous ?? []).filter((item) => item.uuid !== created.uuid), created
            ])
            setSelectedTemplate(created.uuid)
            setCreating(false)
            setCopyWarning(copyFailed)
            void queryClient.invalidateQueries({ queryKey: listQueryKey })
            void queryClient.invalidateQueries({ queryKey: templateQueryKey(created.uuid) })
            void queryClient.invalidateQueries({ queryKey: ['subscriptionTemplate'] })
            notifications.show({ message: copyFailed ? 'Шаблон создан, но сохранение заготовки не подтверждено.' : 'Шаблон создан с выбранной заготовкой.', color: copyFailed ? 'yellow' : 'teal' })
        },
        onError: (error) => {
            void queryClient.invalidateQueries({ queryKey: listQueryKey })
            notifications.show({ message: error instanceof Error ? error.message : 'Создание не подтверждено. Проверьте список.', color: 'red' })
        }
    })
    const mobile = useMediaQuery('(max-width: 48em)')
    return <Modal opened onClose={create.isPending ? () => undefined : onClose} closeOnEscape={!create.isPending}
        closeOnClickOutside={!create.isPending} withCloseButton={!create.isPending} title="Настройка клиентского балансировщика"
        centered={!mobile} fullScreen={mobile} size="lg"
        styles={mobile ? {
            content: { maxHeight: '100dvh', display: 'flex', flexDirection: 'column' },
            body: { minHeight: 0, overflowY: 'auto', paddingBottom: 'max(16px, env(safe-area-inset-bottom))' },
            header: { flexShrink: 0 }
        } : undefined}>
        <Stack>
            {templates.isPending ? <Loader size="sm" /> : templates.isError ? <Alert color="red">Не удалось загрузить Xray JSON шаблоны.</Alert> : <>
                <Select label="Шаблон подписки Xray JSON" data={options}
                    value={uuid || null} onChange={(value) => { setSelectedTemplate(value); setCopyWarning(false) }} allowDeselect={false} disabled={creating}
                    description="Настройка применяется к подпискам, использующим выбранный шаблон." />
                {!creating ? <Button variant="light" onClick={() => {
                    setNewName(''); setBase(uuid || null); setCreating(true); setCopyWarning(false);
                    setPreset('stable'); setPresetStrategy('leastLoad'); setPresetPool('all'); setPresetHosts([]);
                    setPresetDns(''); setPresetRules(''); setWhitelist(''); setInheritDirect(false)
                }}>+ Создать шаблон</Button> :
                    <Card withBorder>
                        <Stack gap="sm">
                            <Text fw={600}>Новый шаблон Xray JSON</Text>
                            <TextInput label="Название шаблона" placeholder="AutoBalancer2" value={newName}
                                onChange={(event) => setNewName(event.currentTarget.value)} disabled={create.isPending}
                                error={newName.length ? nameError : null} required />
                            <Select label="Основа" data={[{ value: 'builtin', label: 'Стандартная конфигурация' }, ...options]}
                                value={base ?? 'builtin'} onChange={(value) => setBase(value === 'builtin' ? null : value)}
                                allowDeselect={false} disabled={create.isPending} />
                            <Select label="Готовая заготовка" data={PRESET_OPTIONS} value={preset}
                                onChange={(value) => { if (value) setPreset(value as Preset) }} allowDeselect={false}
                                disabled={create.isPending} description={PRESET_DESCRIPTIONS[preset]} />
                            {preset === 'manual' && <>
                                <Select label="Алгоритм" data={STRATEGIES} value={presetStrategy}
                                    onChange={(value)=>{if(value) setPresetStrategy(value as AutoBalancerStrategy)}} allowDeselect={false} disabled={create.isPending} />
                                <Radio.Group label="Участники пула" value={presetPool} onChange={(value)=>setPresetPool(value as 'all' | 'selected')}>
                                    <Stack gap="xs"><Radio value="all" label="Все подходящие хосты, включая новые" disabled={create.isPending} />
                                    <Radio value="selected" label="Только выбранные" disabled={create.isPending} /></Stack>
                                </Radio.Group>
                                {presetPool === 'selected' && <MultiSelect label="Хосты (минимум два)" data={hostOptions} value={presetHosts}
                                    onChange={setPresetHosts} searchable disabled={create.isPending || hostsQuery.isPending || profilesQuery.isPending} />}
                                <Textarea label="DNS (объект JSON)" placeholder={'{"servers":["1.1.1.1"],"queryStrategy":"UseIP"}'}
                                    value={presetDns} onChange={(event)=>setPresetDns(event.currentTarget.value)} autosize minRows={2} maxRows={8} disabled={create.isPending} />
                                <Textarea label="Правила маршрутизации (массив JSON)" description="Теги proxy, direct, block. Безусловное правило — только proxy. Пусто = сохранить правила основы."
                                    placeholder={'[{"type":"field","domain":["domain:example.org"],"outboundTag":"direct"}]'}
                                    value={presetRules} onChange={(event)=>setPresetRules(event.currentTarget.value)} autosize minRows={3} maxRows={12} disabled={create.isPending} />
                            </>}
                            <Textarea label="Белый список → напрямую" description="Один домен, Xray-маска, IP или CIDR на строку. Исключения из VPN; применяются перед завершающим правилом proxy."
                                placeholder={'example.org\nfull:example.net\n192.168.10.0/24'} value={whitelist}
                                onChange={(event)=>setWhitelist(event.currentTarget.value)} autosize minRows={3} maxRows={10} disabled={create.isPending} />
                            {replaceRules ? <Checkbox label="Сохранить прямые правила для доменов/IP из выбранной основы" checked={inheritDirect}
                                onChange={(event)=>setInheritDirect(event.currentTarget.checked)} disabled={create.isPending} /> :
                                <Text size="xs" c="dimmed">Существующие правила основы, в том числе direct, будут сохранены.</Text>}
                            {presetError && <Alert color="yellow">{presetError}</Alert>}
                            <Alert color="blue">Создаётся отдельный шаблон. Существующие подписки и хосты не переназначаются автоматически. Автовыбор появляется при наличии минимум двух подходящих хостов в конкретной подписке.</Alert>
                            <Group justify="flex-end">
                                <Button variant="default" disabled={create.isPending} onClick={() => setCreating(false)}>Отмена</Button>
                                <Button disabled={!!nameError || !!presetError} loading={create.isPending} onClick={() => create.mutate()}>Создать</Button>
                            </Group>
                        </Stack>
                    </Card>}
                {copyWarning && <Alert color="yellow">Шаблон создан, но сохранение заготовки не подтверждено. Проверьте его содержимое перед применением.</Alert>}
                {!creating && (!uuid ? <Alert color="yellow">Нет доступных шаблонов.</Alert> : template.isPending ? <Loader size="sm" /> :
                    template.isError || !template.data ? <Alert color="red">Не удалось загрузить шаблон.</Alert> :
                    <BalancerForm key={uuid} template={template.data} onSaved={onClose} />)}
            </>}
        </Stack>
    </Modal>
}

export function ClientAutoBalancerWidget({ global = false }: { global?: boolean }) {
    const queryClient = useQueryClient()
    const [opened, setOpened] = useState(false)
    const [searchParams, setSearchParams] = useSearchParams()
    const directOpen = global && searchParams.get('autopick') === '1'
    const closeSettings = () => {
        setOpened(false)
        if (directOpen) {
            const next = new URLSearchParams(searchParams)
            next.delete('autopick')
            setSearchParams(next, { replace: true })
        }
    }
    const { data, isPending, isError } = useQuery({ queryKey, queryFn: getDefaultTemplate })
    const update = useMutation({
        mutationFn: async ({ target, previous }: { target: boolean; previous: boolean }) => {
            const fresh = await getDefaultTemplate()
            if (fresh.supportsClientAutoBalancer !== true || isBalancerActive(fresh.templateJson) !== previous ||
                (target && incompatibleReason(fresh.templateJson))) throw new Error('Настройка изменилась')
            return patchTemplate(fresh, target)
        },
        onSuccess: (result) => {
            queryClient.setQueryData(queryKey, result)
            queryClient.setQueryData(templateQueryKey(result.uuid), result)
            void queryClient.invalidateQueries({ queryKey: ['subscriptionTemplate'] })
            notifications.show({ message: 'Автовыбор сервера: настройка сохранена', color: 'teal' })
        },
        onError: () => {
            void queryClient.invalidateQueries({ queryKey })
            notifications.show({ message: 'Не удалось сохранить автоподбор. Проверьте конфигурацию и повторите.', color: 'red' })
        }
    })

    if (isPending) return <Loader size="sm" />
    if (isError || !data) return <Alert color="red">Не удалось загрузить шаблон XRAY_JSON Default.</Alert>
    const active = isBalancerActive(data.templateJson)
    const supported = data.supportsClientAutoBalancer === true
    const blocked = incompatibleReason(data.templateJson)
    return (
        <Stack gap="sm">
            <Group justify="space-between" align="center">
                <Text fw={600}>🎲 Автовыбор сервера · Default</Text>
                <Switch checked={active} disabled={!supported || update.isPending || (!!blocked && !active)}
                    onChange={(event) => update.mutate({ target: event.currentTarget.checked, previous: active })}
                    aria-label="Динамический автовыбор сервера" />
            </Group>
            <Text size="sm" c="dimmed">
                Добавляет отдельный профиль в подписку Xray JSON. Обычные хосты остаются доступны.
                Пул обновляется при каждом запросе подписки, скрытые, отключённые и 4G-хосты исключаются.
            </Text>
            {!supported && <Alert color="yellow">Требуется обновление backend-X.</Alert>}
            {blocked && <Alert color="yellow">{INCOMPATIBLE_LABEL[blocked]} Автоподбор недоступен.</Alert>}
            {global ?
                <Button variant="light" onClick={() => setOpened(true)}>Настроить автовыбор сервера</Button> :
                <Button variant="light" component={Link} to={ROUTES.DASHBOARD.TEMPLATES.TEMPLATES_BY_TYPE.replace(':type', 'XRAY_JSON') + '?autopick=1'}>
                    Настроить хосты и добавление в подписку
                </Button>}
            {global && (opened || directOpen) && <BalancerSettingsModal onClose={closeSettings} />}
        </Stack>
    )
}
