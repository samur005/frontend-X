import { Alert, Badge, Button, Card, Checkbox, Group, Loader, NumberInput, Select, SimpleGrid, Stack, Text } from '@mantine/core'
import { modals } from '@mantine/modals'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TbRefresh, TbShieldCheck, TbWorld } from 'react-icons/tb'
import { executeMaintenance } from '@pages/dashboard/maintenance/maintenance.api'
import { asRecord, asRows, isJobId, parseCapabilities, resolveQueuedResult, safeLabel, type Action, type Data } from '@pages/dashboard/maintenance/maintenance.model'

type Tx = (russian: string, english: string) => string
type Prefix = 'subscriptionpage' | 'subscriptionrules'
const pause = (signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
    if (signal?.aborted) { reject(signal.reason); return }
    const stop = () => { clearTimeout(timer); signal?.removeEventListener('abort', stop); reject(signal?.reason) }
    const timer = setTimeout(() => { signal?.removeEventListener('abort', stop); resolve() }, 1000)
    signal?.addEventListener('abort', stop, { once: true })
})
async function run(action: Action, payload: Data = {}, confirm = false, signal?: AbortSignal) {
    return asRecord(await resolveQueuedResult(await executeMaintenance(action,payload,confirm,signal),
        (id, s) => executeMaintenance('job.status', { id }, false, s), pause, signal, 1200))
}

function useOperation(prefix: Prefix, enabled: boolean, t: Tx) {
    const [state,setState]=useState<Data>({})
    const [plan,setPlan]=useState<Data|null>(null)
    const [result,setResult]=useState<Data|null>(null)
    const [error,setError]=useState('')
    const [busy,setBusy]=useState(false)
    const [confirmed,setConfirmed]=useState(false)
    const lock=useRef(false), mounted=useRef(false)
    const queryClient=useQueryClient()
    const clear=()=>{setPlan(null);setResult(null);setError('');setConfirmed(false)}
    const readStatus = async (signal?: AbortSignal) => {
        const response=await run(`${prefix}.status`,{},false,signal)
        if (!mounted.current || signal?.aborted) return
        setState(response)
        if (response.status !== 'ok') setError(safeLabel(response.message)||t('Состояние недоступно.','Status unavailable.'))
    }
    useEffect(()=>{
        mounted.current=true
        const c=new AbortController()
        if (enabled) {
            lock.current=true;setBusy(true)
            void readStatus(c.signal).catch(()=>{if(!c.signal.aborted&&mounted.current)setError(t('Не удалось получить состояние.','Could not fetch status.'))})
                .finally(()=>{if(!c.signal.aborted&&mounted.current){lock.current=false;setBusy(false)}})
        }
        return()=>{mounted.current=false;c.abort();lock.current=false}
    // status reload only when availability changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    },[enabled,prefix])
    const perform = async (action:'status'|'plan'|'apply'|'recover',payload:Data={},confirm=false)=>{
        if (!enabled||lock.current) return
        lock.current=true;setBusy(true);setError('')
        if (action==='status'||action==='plan') clear()
        try {
            if (action==='status') {await readStatus();return}
            const r=await run(`${prefix}.${action}`,payload,confirm)
            if(!mounted.current)return
            if(action==='plan'){
                if(r.status==='ok'&&isJobId(r.planId)){setPlan(r);setConfirmed(false)}
                else setError(safeLabel(r.message)||t('Проверка не пройдена.','Preflight failed.'))
            } else {
                setResult(r)
                if(r.status!=='ok')setError(safeLabel(r.message)||t('Операция не подтверждена. Проверьте журнал.','Operation not confirmed. Inspect the journal.'))
                await readStatus()
                if(prefix==='subscriptionrules')await queryClient.invalidateQueries({queryKey:['subscriptionSettings']})
            }
        } catch {
            if(mounted.current)setError(action==='apply'||action==='recover'
                ?t('Ответ потерян. Проверьте состояние и журнал перед повторной операцией.','Response lost. Check status and journal before retrying.')
                :t('Не удалось получить ответ от сервера.','Server did not respond.'))
        } finally {lock.current=false;if(mounted.current)setBusy(false)}
    }
    const apply=()=>{
        if(!confirmed||!isJobId(plan?.planId)||busy)return
        const id=plan.planId;setPlan(null);setConfirmed(false)
        void perform('apply',{planId:id},true)
    }
    const recover=(id:unknown)=>{
        if(!isJobId(id)||busy)return
        modals.openConfirmModal({title:t('Восстановление','Recovery'),children:<Text size="sm">{t('Восстановить прежние настройки из журнала незавершённой операции?','Restore the previous settings from the unfinished operation journal?')}</Text>,
            labels:{confirm:t('Восстановить','Recover'),cancel:t('Отмена','Cancel')},confirmProps:{color:'orange'},onConfirm:()=>void perform('recover',{operationId:id},true)})
    }
    return {state,plan,result,error,busy,confirmed,setConfirmed,clear,perform,apply,recover}
}
type Operation = ReturnType<typeof useOperation>

function OperationMessages({op,t}:{op:Operation;t:Tx}) {
    return <>
        {op.error&&<Alert color="red">{op.error}</Alert>}
        {op.result&&<Alert color={op.result.status==='ok'?'teal':'orange'} title={op.result.status==='ok'?t('Операция подтверждена','Operation verified'):t('Требуется проверка','Check required')}>
            {safeLabel(op.result.rollback)&&<Text size="sm">{t('Откат','Rollback')}: {safeLabel(op.result.rollback)}</Text>}
            {safeLabel(op.result.backupId)&&<Text size="xs" style={{overflowWrap:'anywhere'}}>{t('Резервная копия','Backup')}: {safeLabel(op.result.backupId)}</Text>}
        </Alert>}
        {asRows(op.state.pendingOperations).map(row=>isJobId(row.id)&&<Alert key={row.id} color="orange" title={t('Незавершённая операция','Unfinished operation')}>
            <Stack gap="xs">
                <Text size="sm">{t('Новые изменения заблокированы до отката.','New changes are blocked until recovery.')}</Text>
                <Button size="xs" color="orange" variant="light" disabled={op.busy} onClick={()=>op.recover(row.id)}>{t('Восстановить','Recover')}</Button>
            </Stack>
        </Alert>)}
    </>
}

function mode(v:unknown,t:Tx) {
    return v==='orion'?'Orion':v==='dark_premium'?'Dark Premium':v==='light_glass'?'Light Glass':v==='color_modern'?'Color Modern':
        v==='standard'?t('Стандартная (оригинал)','Standard (original)'):v==='custom'?t('Пользовательская / прежняя Orion','Custom / older Orion'):t('Неизвестно','Unknown')
}
function flag(v:unknown,t:Tx) {
    return v===true?t('Да','Yes'):v===false?t('Нет','No'):'—'
}
function Summary({value,t}:{value:Data;t:Tx}) {
    const list=Array.isArray(value.ruleTypes)?value.ruleTypes.map(s=>safeLabel(s)).join(' → '):''
    return <Stack gap={4}>
        <Text size="sm">{t('Правила ответов','Response rules')}: {safeLabel(value.rulesCount)||'—'}</Text>
        {!!list&&<Text size="xs" c="dimmed" style={{overflowWrap:'anywhere'}}>{list}</Text>}
        <Text size="sm">{t('JSON по основной ссылке','JSON at base URL')}: {flag(value.serveJson,t)}</Text>
        <Text size="sm">{t('Запрет дополнительных путей','Block extra paths')}: {flag(value.disablePaths,t)}</Text>
        <Text size="sm">{t('Лимит HWID','HWID limit')}: {flag(value.hwidEnabled,t)} · {safeLabel(value.hwidLimit)||'—'}</Text>
    </Stack>
}
function ConfirmPlan({op,t}:{op:Operation;t:Tx}) {
    return <Stack gap="xs">
        <Checkbox checked={op.confirmed} disabled={op.busy} onChange={e=>op.setConfirmed(e.currentTarget.checked)}
            label={t('Подтверждаю указанные изменения и создание резервной копии.','Confirm the displayed changes and pre-change backup.')}/>
        <Button color="orange" disabled={!op.confirmed||op.busy} loading={op.busy} onClick={op.apply}>{t('Применить','Apply')}</Button>
        <Button variant="subtle" disabled={op.busy} onClick={op.clear}>{t('Отмена','Cancel')}</Button>
    </Stack>
}
const toggleValue=(v:string|null):boolean|null=>v==='yes'?true:v==='no'?false:null

function RulesCard({enabled,t}:{enabled:boolean;t:Tx}) {
    const op=useOperation('subscriptionrules',enabled,t)
    const [preset,setPreset]=useState('unchanged')
    const [json,setJson]=useState('unchanged')
    const [paths,setPaths]=useState('unchanged')
    const [hwid,setHwid]=useState('unchanged')
    const [limit,setLimit]=useState<string|number>('')
    const [restore,setRestore]=useState<string|null>(null)
    const disabled=op.busy||op.state.status!=='ok'||asRows(op.state.pendingOperations).length>0
    const toggles=[{value:'unchanged',label:t('Без изменений','Unchanged')},{value:'yes',label:t('Включить','Enable')},{value:'no',label:t('Выключить','Disable')}]
    const lockFields=disabled||Boolean(restore)
    const backups=asRows(op.state.backups).filter(r=>typeof r.id==='string'&&(isJobId(r.id)||/^rules-\d{8}-\d{6}\.json$/.test(r.id)))
    return <Card withBorder padding="md">
        <Stack gap="sm">
            <Group justify="space-between"><Group gap="xs"><TbShieldCheck size={20}/><Text fw={600}>{t('Подписки и правила ответов','Subscriptions and response rules')}</Text></Group>
                <Button size="xs" variant="subtle" disabled={!enabled||op.busy} leftSection={<TbRefresh size={16}/>} onClick={()=>void op.perform('status')}>{t('Обновить','Refresh')}</Button></Group>
            {!enabled?<Alert color="orange">{t('Обновите backend и службу обслуживания для расширенных настроек.','Update backend and maintenance host service to use these settings.')}</Alert>:<>
                <OperationMessages op={op} t={t}/>
                {op.busy&&<Group><Loader size="xs"/><Text size="xs">{t('Операция на сервере…','Server operation…')}</Text></Group>}
                {op.state.status==='ok'&&<Summary value={asRecord(op.state.current)} t={t}/>}
                <Alert color="yellow">{t('Глобальная настройка. Строгий режим может отключить неподдерживаемые клиенты. Замена правил затрагивает все подписки; JSON/HWID и правила путей не меняются без явного выбора.','Global settings. Strict mode may block unrecognized clients. A preset replaces all response rules; JSON/HWID and path settings change only when explicitly selected.')}</Alert>
                <Select label={t('Шаблон правил','Response rules preset')} disabled={lockFields} value={preset} allowDeselect={false}
                    data={[{value:'unchanged',label:t('Без изменений','Unchanged')},{value:'standard',label:t('Стандартный: браузеры + fallback','Standard: browsers + fallback')},{value:'strict',label:t('Строгий: список клиентов, остальные 404','Strict: known clients, others 404')},{value:'allow_all',label:t('Разрешить все: XRAY Base64','Allow all: XRAY Base64')}]} onChange={v=>{setPreset(v||'unchanged');op.clear()}}/>
                <SimpleGrid cols={{base:1,sm:2}}>
                    <Select label={t('JSON по основной ссылке','JSON at base URL')} disabled={lockFields} value={json} data={toggles} allowDeselect={false} onChange={v=>{setJson(v||'unchanged');op.clear()}}/>
                    <Select label={t('Запрет дополнительных путей (/json, /mihomo)','Block extra paths (/json, /mihomo)')} disabled={lockFields} value={paths} data={toggles} allowDeselect={false} onChange={v=>{setPaths(v||'unchanged');op.clear()}}/>
                    <Select label={t('Ограничение устройств HWID','HWID device limit')} disabled={lockFields} value={hwid} data={toggles} allowDeselect={false} onChange={v=>{setHwid(v||'unchanged');op.clear()}}/>
                    <NumberInput label={t('Количество устройств (1–20)','Device count (1–20)')} placeholder={t('Без изменений','Unchanged')} disabled={lockFields} min={1} max={20} allowDecimal={false} value={limit} onChange={v=>{setLimit(v);op.clear()}}/>
                </SimpleGrid>
                <Select label={t('Восстановить архив настроек (отдельная операция)','Restore settings backup (separate operation)')} disabled={disabled}
                    value={restore} clearable data={backups.map(r=>({value:String(r.id),label:safeLabel(r.createdAt)||String(r.id)}))}
                    onChange={v=>{setRestore(v);op.clear()}}/>
                <Button variant="light" disabled={disabled||(!restore&&limit!==''&&(typeof limit!=='number'||!Number.isInteger(limit)||limit<1||limit>20))} onClick={()=>{
                    void op.perform('plan',restore?{preset:'unchanged',disablePaths:null,serveJson:null,hwidEnabled:null,hwidLimit:null,restoreId:restore}:
                        {preset,disablePaths:toggleValue(paths),serveJson:toggleValue(json),hwidEnabled:toggleValue(hwid),hwidLimit:typeof limit==='number'?limit:null,restoreId:null})
                }}>{t('Предварительная проверка','Preview changes')}</Button>
                {op.plan&&<Stack gap="sm">
                    <Badge color="orange">{t('План действует 5 минут','Plan valid for 5 minutes')}</Badge>
                    <SimpleGrid cols={{base:1,sm:2}}>
                        <Card withBorder><Text fw={600} size="sm">{t('До','Before')}</Text><Summary value={asRecord(op.plan.before)} t={t}/></Card>
                        <Card withBorder><Text fw={600} size="sm">{t('После','After')}</Text><Summary value={asRecord(op.plan.after)} t={t}/></Card>
                    </SimpleGrid>
                    <ConfirmPlan op={op} t={t}/>
                </Stack>}
            </>}
        </Stack>
    </Card>
}
function PageCard({enabled,t}:{enabled:boolean;t:Tx}) {
    const op=useOperation('subscriptionpage',enabled,t)
    const [target,setTarget]=useState<string|null>(null)
    const disabled=op.busy||op.state.status!=='ok'||asRows(op.state.pendingOperations).length>0
    return <Card withBorder padding="md">
        <Stack gap="sm">
            <Group justify="space-between"><Group gap="xs"><TbWorld size={20}/><Text fw={600}>{t('Страница подписки','Subscription page')}</Text></Group>
                <Button size="xs" variant="subtle" disabled={!enabled||op.busy} leftSection={<TbRefresh size={16}/>} onClick={()=>void op.perform('status')}>{t('Обновить','Refresh')}</Button></Group>
            {!enabled?<Alert color="orange">{t('Обновите backend и службу обслуживания.','Update backend and maintenance host service.')}</Alert>:<>
                <OperationMessages op={op} t={t}/>
                {op.busy&&<Group><Loader size="xs"/><Text size="xs">{t('Операция на сервере…','Server operation…')}</Text></Group>}
                {op.state.status==='ok'&&<Text size="sm">{t('Текущий шаблон','Current template')}: <Badge>{mode(op.state.mode,t)}</Badge></Text>}
                <Text size="sm" c="dimmed">{t('Orion и три новых дизайна: локальные шаблоны с фактическими данными подписки, списком приложений из конфигурации, QR и копированием. AntiBS2client: официальные релизы Android и Windows, добавление ссылки вручную. Внешние скрипты и удалённая переадресация отключены. Стандартная страница берётся из текущего образа.','Orion and three additional designs: local templates with actual subscription data, configured apps, QR and copy. AntiBS2client: official Android and Windows releases and manual link import. External scripts and remote redirects are disabled. The standard page is restored from the current image.')}</Text>
                <Alert color="yellow">{t('При применении кратковременно перезапустится только контейнер страницы подписки. Панель, база, ноды и Telegram-бот не перезапускаются.','Applying briefly recreates only the subscription page container. The panel, database, nodes and Telegram bot are not restarted.')}</Alert>
                <Select label={t('Шаблон','Template')} disabled={disabled} value={target} data={[{value:'standard',label:t('Стандартная страница (оригинал)','Standard page (original)')},{value:'orion',label:'Orion'},
                    {value:'dark_premium',label:t('Dark Premium · тёмная','Dark Premium · dark')},{value:'light_glass',label:t('Light Glass · светлая','Light Glass · light')},
                    {value:'color_modern',label:t('Color Modern · цветная','Color Modern · colorful')}]} onChange={v=>{setTarget(v);op.clear()}}/>
                <Button variant="light" disabled={disabled||!target||target===op.state.mode} onClick={()=>void op.perform('plan',{target})}>{t('Предварительная проверка','Preview changes')}</Button>
                {op.plan&&<Stack gap="xs">
                    <Badge color="orange">{t('План действует 5 минут','Plan valid for 5 minutes')}</Badge>
                    <Text size="sm">{mode(op.plan.before,t)} → {mode(op.plan.after,t)}</Text>
                    <Text size="sm">{t('Перезапуск только','Recreate only')}: {safeLabel(op.plan.recreateService)}</Text>
                    <ConfirmPlan op={op} t={t}/>
                </Stack>}
            </>}
        </Stack>
    </Card>
}

export function SubscriptionAdvancedFeature() {
    const {i18n}=useTranslation()
    const ru=(i18n.resolvedLanguage||i18n.language).startsWith('ru')
    const t:Tx=(r,e)=>ru?r:e
    const caps=useQuery({queryKey:['maintenance','capabilities'],queryFn:({signal})=>executeMaintenance('capabilities',{},false,signal),retry:false,staleTime:30000})
    const supported=parseCapabilities(caps.data)
    const enabled=(prefix:Prefix)=>['status','plan','apply','recover'].every(action=>supported.has(`${prefix}.${action}` as Action))&&supported.has('job.status')
    if(caps.isPending)return <Loader size="sm"/>
    return <SimpleGrid cols={{base:1,md:2}}>
        <RulesCard enabled={enabled('subscriptionrules')} t={t}/>
        <PageCard enabled={enabled('subscriptionpage')} t={t}/>
    </SimpleGrid>
}
