import { Alert, Badge, Button, Card, Checkbox, Group, Modal, MultiSelect, PasswordInput, Stack, Switch, Text, TextInput } from '@mantine/core'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TbNetwork, TbRefresh } from 'react-icons/tb'
import { executeMaintenance } from './maintenance.api'
import { asRecord, asRows, isJobId, parseJob, safeLabel, type Action, type Data } from './maintenance.model'
import { netbirdApplyPayload, netbirdFixedOriginValid, netbirdJoinAvailable, netbirdPlanId, netbirdPlanMatchesOrigin, netbirdPlanPayload } from './netbird-setup.model'

const wait=(signal:AbortSignal)=>new Promise<void>((resolve,reject)=>{
    const stop=()=>{clearTimeout(timer);signal.removeEventListener('abort',stop);reject(new Error('aborted'))}
    const timer=setTimeout(()=>{signal.removeEventListener('abort',stop);resolve()},1200)
    if(signal.aborted){stop();return} signal.addEventListener('abort',stop,{once:true})
})

export function NetbirdSetupFeature({supported,disabled}:{supported:Set<Action>;disabled:boolean}) {
    const {i18n}=useTranslation(), ru=(i18n.resolvedLanguage||i18n.language||'').startsWith('ru')
    const l=(r:string,e:string)=>ru?r:e
    const query=useQueryClient()
    const [opened,setOpened]=useState(false),[busy,setBusy]=useState(false),[catalog,setCatalog]=useState<Data>({}),[plan,setPlan]=useState<Data>({})
    const [panel,setPanel]=useState(true),[nodes,setNodes]=useState<string[]>([]),[join,setJoin]=useState(false),[origin,setOrigin]=useState('')
    const [fixedOriginIp,setFixedOriginIp]=useState(''),[originApproved,setOriginApproved]=useState(false)
    const [keys,setKeys]=useState<Record<string,string>>({}),[confirmed,setConfirmed]=useState(false),[error,setError]=useState(''),[uncertain,setUncertain]=useState(false)
    const [jobId,setJobId]=useState<string|null>(null)
    const lock=useRef(false),controller=useRef<AbortController|null>(null),alive=useRef(true)
    useEffect(()=>{alive.current=true;return()=>{alive.current=false;controller.current?.abort()}},[])
    const clearSecrets=()=>{setKeys({});setConfirmed(false)}
    async function readExisting(id:string,signal:AbortSignal):Promise<unknown> {
        for(let i=0;i<600;i++){
            signal.throwIfAborted()
            const state=parseJob(await executeMaintenance('job.status',{id},false,signal))
            if(!state||state.state==='failed')throw new Error('job_failed')
            if(state.state==='succeeded')return state.result
            await wait(signal)
        }
        throw new Error('job_pending')
    }
    async function request(action:Action,payload:Data={},confirm=false,signal:AbortSignal) {
        let initial:Data
        try{initial=asRecord(await executeMaintenance(action,payload,confirm,signal))}
        finally{if(action==='netbird.setup.apply')delete payload.setupKeys}
        if(!isJobId(initial.jobId))return initial
        if(action==='netbird.setup.apply'&&alive.current)setJobId(initial.jobId)
        return asRecord(await readExisting(initial.jobId,signal))
    }
    async function guarded(fn:(signal:AbortSignal)=>Promise<void>,mutation=false) {
        if(lock.current)return
        lock.current=true;setBusy(true);setError('');controller.current=new AbortController();const signal=controller.current.signal
        try{await fn(signal)}catch{if(!signal.aborted&&alive.current){setError(l('Не удалось подтвердить результат. Проверьте состояние на сервере.','Operation was not confirmed. Check server status.'));if(mutation)setUncertain(true)}}
        finally{lock.current=false;if(alive.current)setBusy(false)}
    }
    function open(){
        setOpened(true);setPlan({});setUncertain(false);setJobId(null);clearSecrets();setNodes([]);setJoin(false);setOrigin('');setFixedOriginIp('');setOriginApproved(false)
        void guarded(async signal=>{const c=await request('netbird.setup.catalog',{},false,signal);setCatalog(c);setPanel(asRecord(c.panel).installed!==true)})
    }
    function resetPlan(){setPlan({});setJobId(null);setUncertain(false);clearSecrets()}
    function refresh(){void guarded(async signal=>{const c=await request('netbird.setup.catalog',{},false,signal);setCatalog(c);if(!netbirdJoinAvailable(c)){setJoin(false);setOriginApproved(false);clearSecrets()}void query.invalidateQueries({queryKey:['maintenance','status','netbird.status']})})}
    const approvedOrigin=originApproved?{managementUrl:origin,fixedOriginIp}:undefined
    function preview(){const p=netbirdPlanPayload(panel,nodes,join,origin,catalog,fixedOriginIp,originApproved);if(!p)return;clearSecrets();setPlan({});setJobId(null);setUncertain(false);void guarded(async signal=>{setPlan(await request('netbird.setup.plan',p,false,signal))})}
    function apply(){const payload=netbirdApplyPayload(supported,plan,keys,Date.now()/1000,catalog,approvedOrigin);if(!payload||!confirmed)return;clearSecrets();setUncertain(true);void guarded(async signal=>{const result=await request('netbird.setup.apply',payload,true,signal);setPlan(result);setUncertain(false);setJobId(null);void query.invalidateQueries({queryKey:['maintenance','status','netbird.status']})},true)}
    function inspect(id:unknown){if(!netbirdPlanId(id))return;void guarded(async signal=>{const result=await request('netbird.setup.status',{planId:id},false,signal);setPlan(result);setUncertain(result.state==='applying');void query.invalidateQueries({queryKey:['maintenance','status','netbird.status']})})}
    function poll(){if(!jobId)return;void guarded(async signal=>{setPlan(asRecord(await readExisting(jobId,signal)));setUncertain(false);setJobId(null);void query.invalidateQueries({queryKey:['maintenance','status','netbird.status']})},true)}
    function recover(id:unknown){if(!netbirdPlanId(id)||!supported.has('netbird.setup.recover'))return;void guarded(async signal=>{setPlan(await request('netbird.setup.recover',{planId:id},true,signal));setUncertain(false);setJobId(null);void query.invalidateQueries({queryKey:['maintenance','status','netbird.status']})},true)}
    function close(){if(busy)return;clearSecrets();setOpened(false);setPlan({});setUncertain(false);setJobId(null)}
    if(!supported.has('netbird.setup.catalog')||!supported.has('netbird.setup.plan')||!supported.has('job.status'))return null
    const candidates=asRows(catalog.nodes).filter(v=>v.sshEnrolled===true&&typeof v.uuid==='string').map(v=>({value:String(v.uuid),label:safeLabel(v.name)||String(v.uuid)}))
    const pending=Array.isArray(catalog.pendingOperations)?catalog.pendingOperations.filter(netbirdPlanId):[]
    const recent=asRows(catalog.recentOperations).filter(v=>netbirdPlanId(v.planId)&&!pending.includes(String(v.planId)))
    const rows=asRows(plan.targets), result=asRows(plan.results), planReady=plan.state==='planned'&&!uncertain
    const planOriginMatches=netbirdPlanMatchesOrigin(plan,catalog,approvedOrigin)
    const canApply=netbirdApplyPayload(supported,plan,keys,Date.now()/1000,catalog,approvedOrigin)!==null&&confirmed&&!uncertain
    const label=(state:unknown)=>({installed:l('Установлен','Installed'),connected:l('Подключён','Connected'),connected_overlay_blocked:l('Подключён, порт управления через NetBird недоступен','Connected; overlay management port unreachable'),failed_disconnected:l('Ошибка, новое подключение отключено','Failed; new connection disconnected'),recovery_required:l('Требуется проверка восстановления','Recovery check required'),recovered_observed:l('Состояние проверено','State inspected'),failed:l('Не подтверждено','Not confirmed'),joining:l('Регистрация','Registering'),started:l('Выполняется','Running')} as Record<string,string>)[String(state)]||'—'
    return <><Button leftSection={<TbNetwork/>} disabled={disabled} onClick={open}>{l('Установить / настроить NetBird','Install / set up NetBird')}</Button>
        <Modal opened={opened} onClose={close} title={l('Мастер NetBird','NetBird wizard')} centered size="lg" closeOnEscape={!busy} closeOnClickOutside={!busy} withCloseButton={!busy}>
            <Stack gap="md">
                <Alert color="blue">{l('Устанавливает клиент панели и выбранных нод с проверенным SSH. Не переносит адреса управления, DNS и рабочие маршруты. Для подключения нужны одноразовые setup-key из вашей сети NetBird. Проверка TCP не подтверждает авторизацию RPC.','Installs the panel and chosen nodes using enrolled, verified SSH. Does not migrate management addresses, DNS or existing routes. Joining requires one-time setup keys from your NetBird network. TCP checks are not authenticated RPC checks.')}</Alert>
                {error&&<Alert color="orange">{error}</Alert>}
                {catalog.applyEnabled===false&&<Alert color="orange">{l('Установка ещё не прошла проверку на реальном хосте. Можно подготовить план, но применение заблокировано.','Installation has not yet been qualified on a real host. Preview is available; apply is blocked.')}</Alert>}
                {catalog.remoteInstallEnabled===false&&<Alert color="yellow">{l('Установка через SSH на удалённых нодах ещё проверяется. Сейчас можно установить клиент только на сервере панели.','Remote SSH installation is still being qualified. Currently installation is available only on the panel host.')}</Alert>}
                {catalog.status==='ok'&&!netbirdJoinAvailable(catalog)&&<Alert color="yellow">{l('Автоматическое подключение к фиксированному серверу NetBird ещё проверяется. Установка клиента выполняется отдельно, после неё подключение доступно через rr.','Automatic fixed-origin joining is still being qualified. Install the client separately, then use rr to join.')}</Alert>}
                {!!pending.length&&<Alert color="orange"><Stack gap="xs"><Text size="sm">{l('Есть незавершённая операция; сначала проверьте её.','An unfinished operation must be checked first.')}</Text>{pending.map(id=><Group key={id}><Button size="xs" disabled={busy} onClick={()=>inspect(id)}>{l('Статус','Status')} {id.slice(0,8)}</Button>{supported.has('netbird.setup.recover')&&<Button size="xs" variant="light" color="orange" disabled={busy} onClick={()=>recover(id)}>{l('Проверить после прерывания','Inspect after interruption')}</Button>}</Group>)}</Stack></Alert>}
                {!!recent.length&&<Group gap="xs"><Text size="xs" c="dimmed">{l('Последние операции (сохранённый результат)','Recent operations (recorded result)')}</Text>{recent.map(op=><Button key={String(op.planId)} size="compact-xs" variant="subtle" disabled={busy} onClick={()=>inspect(op.planId)}>{String(op.planId).slice(0,8)}</Button>)}</Group>}
                <Switch label={l('Сервер панели','Panel server')} checked={panel} disabled={busy||uncertain} onChange={e=>{setPanel(e.currentTarget.checked);resetPlan()}}/>
                <MultiSelect label={l('Ноды (до 3 за операцию)','Nodes (up to 3 per operation)')} data={candidates} value={nodes} onChange={value=>{if(value.length<=3){setNodes(value);resetPlan()}}} maxValues={3} disabled={busy||uncertain||catalog.remoteInstallEnabled!==true} searchable nothingFoundMessage={l('Нет нод с проверенным SSH','No nodes with enrolled SSH')}/>
                <Text size="xs" c="dimmed">{l('Отображаются только серверы с заранее зарегистрированным SSH-ключом и проверенным отпечатком.','Only hosts with pre-enrolled SSH keys and verified host identity are shown.')}</Text>
                <Switch label={l('Подключить к своему серверу с фиксированным IP','Join own fixed-IP NetBird server')} checked={join} disabled={busy||uncertain||(!join&&(!panel||asRecord(catalog.panel).managementConnected!==false||!netbirdJoinAvailable(catalog)))} onChange={e=>{setJoin(e.currentTarget.checked);setOriginApproved(false);resetPlan()}}/>
                {join&&<Stack gap="xs">
                    <Alert color="blue">{l('Требуется выбранная и отключённая от NetBird панель. Поддерживается только собственный сервер с одним заранее проверенным публичным IPv4 и HTTPS-доменом. Management, Signal и Relay должны работать на этом адресе. NetBird Cloud не поддерживается.','The panel must be selected and disconnected from NetBird. Only your own server with one verified public IPv4 and HTTPS hostname is supported. Management, Signal and Relay must use this address. NetBird Cloud is not supported.')}</Alert>
                    <TextInput label={l('HTTPS-адрес управления NetBird','NetBird management HTTPS origin')} placeholder="https://mesh.example.net" value={origin} onChange={e=>{setOrigin(e.currentTarget.value);setOriginApproved(false);resetPlan()}} disabled={busy||uncertain} description={l('Только домен в нижнем регистре, без пути, порта или завершающего слеша.','Lowercase hostname only, without a path, explicit port or trailing slash.')}/>
                    <TextInput label={l('Подтверждённый публичный IPv4 сервера','Verified public server IPv4')} placeholder="IPv4" value={fixedOriginIp} onChange={e=>{setFixedOriginIp(e.currentTarget.value);setOriginApproved(false);resetPlan()}} disabled={busy||uncertain} description={l('Укажите один фактический IPv4 своего сервера.','Enter the single actual IPv4 address of your server.')}/>
                    <Checkbox label={l('Я управляю этим сервером и подтверждаю указанный HTTPS-домен и IPv4 для Management, Signal и Relay.','I control this server and approve this HTTPS hostname and IPv4 for Management, Signal and Relay.')} checked={originApproved} disabled={busy||uncertain||!netbirdJoinAvailable(catalog)||!netbirdFixedOriginValid(origin,fixedOriginIp)} onChange={e=>{setOriginApproved(e.currentTarget.checked);resetPlan()}}/>
                </Stack>}
                <Group><Button variant="light" leftSection={<TbRefresh/>} disabled={busy} onClick={refresh}>{l('Обновить','Refresh')}</Button><Button loading={busy&&!rows.length} disabled={uncertain||!!pending.length||!netbirdPlanPayload(panel,nodes,join,origin,catalog,fixedOriginIp,originApproved)} onClick={preview}>{l('Проверить и подготовить план','Check and preview')}</Button></Group>
                {plan.join===true&&<Alert color={planOriginMatches?'blue':'orange'}>{planOriginMatches?<Text size="sm">{l('Подтверждённый адрес плана','Approved plan origin')}: {safeLabel(plan.managementUrl)} · {safeLabel(plan.fixedOriginIp)}</Text>:l('План подключения не соответствует выбранному и подтверждённому адресу либо возможность подключения отключена. Создайте новый план.','Join plan does not match the selected, approved origin or joining is unavailable. Prepare a new plan.')}</Alert>}
                {!!rows.length&&<Stack gap="xs"><Text fw={600}>{l('План','Plan')}</Text>{rows.map(row=><Card key={String(row.target)} withBorder padding="sm"><Group justify="space-between"><Text fw={500}>{safeLabel(row.label)}</Text><Badge color="blue">{row.install===true?l('Установить','Install'):l('Уже установлен','Already installed')}</Badge></Group><Text size="xs" c="dimmed">NetBird {safeLabel(row.packageVersion)||'—'}</Text>{planReady&&plan.applyEnabled===true&&planOriginMatches&&row.needsKey===true&&typeof row.target==='string'&&<PasswordInput mt="xs" label={l('Одноразовый setup-key','One-time setup key')} autoComplete="new-password" value={keys[row.target]||''} onChange={e=>{const v=e.currentTarget.value;const id=String(row.target);setKeys(old=>({...old,[id]:v}))}}/>}</Card>)}</Stack>}
                {planReady&&plan.applyEnabled===true&&planOriginMatches&&<><Checkbox label={plan.join===true?l('Подтверждаю подключение только выбранных серверов к указанному фиксированному адресу','Confirm joining only selected servers to the displayed fixed origin'):l('Подтверждаю установку только выбранных серверов','Confirm installation only on selected servers')} checked={confirmed} onChange={e=>setConfirmed(e.currentTarget.checked)}/><Button disabled={!canApply||busy} loading={busy} onClick={apply}>{l('Применить план','Apply plan')}</Button></>}
                {uncertain&&<Alert color="orange"><Stack gap="xs"><Text>{l('Запрос уже отправлен либо его результат неизвестен. Не отправляйте его повторно.','The request was sent or its result is unknown. Do not submit it again.')}</Text><Group>{jobId&&<Button size="xs" disabled={busy} onClick={poll}>{l('Проверить задание','Check job')}</Button>}{netbirdPlanId(plan.planId)&&<Button size="xs" disabled={busy} onClick={()=>inspect(plan.planId)}>{l('Статус операции','Operation status')}</Button>}</Group></Stack></Alert>}
                {!!result.length&&<Stack gap="xs"><Text fw={600}>{l('Результаты','Results')}</Text>{result.map(row=><Card key={String(row.target)} withBorder padding="sm"><Text fw={600}>{safeLabel(row.label)}</Text><Text size="sm">{label(row.state)}</Text>{safeLabel(row.overlayAddress)&&<Text size="xs">NetBird: {safeLabel(row.overlayAddress)}</Text>}<Text size="xs">{l('Прежние маршруты и DNS','Existing routes and DNS')}: {row.routeDnsPreserved===true?l('сохранены','preserved'):l('не подтверждено','not confirmed')}</Text>{Object.keys(asRecord(row.paths)).length>0&&<Text size="xs">{l('TCP: публичный / NetBird','TCP: public / NetBird')}: {safeLabel(asRecord(asRecord(row.paths).public).tcp)||'—'} / {safeLabel(asRecord(asRecord(row.paths).overlay).tcp)||'—'}</Text>}</Card>)}</Stack>}
            </Stack>
        </Modal></>
}
