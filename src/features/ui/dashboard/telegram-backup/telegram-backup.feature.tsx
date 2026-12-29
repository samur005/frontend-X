import { Alert, Badge, Button, Card, Checkbox, Group, NumberInput, PasswordInput, Select, Stack, Switch, Text, TextInput, Title } from '@mantine/core'
import { modals } from '@mantine/modals'
import { useState, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { executeMaintenance } from '@pages/dashboard/maintenance/maintenance.api'
import { asRecord, asRows, isBackupId, resolveQueuedResult, type Action, type Data } from '@pages/dashboard/maintenance/maintenance.model'
import { useGetNodes } from '@shared/api/hooks'

const delay=()=>new Promise<void>(r=>setTimeout(r,1000))
const text=(v:unknown)=>typeof v==='string'?v:''
const fmt=(v:unknown)=>typeof v==='number'&&v>0?new Date(v*1000).toLocaleString():'—'
type Props={supported:Set<Action>, backups:Data[], disabled?:boolean}
export function TelegramBackupFeature({supported,backups,disabled}:Props) {
    const {i18n}=useTranslation()
    const l=(ru:string,en:string)=>i18n.language.startsWith('ru')?ru:en
    const [state,setState]=useState<Data|null>(null)
    const [busy,setBusy]=useState(false)
    const [error,setError]=useState('')
    const [notice,setNotice]=useState('')
    const lock=useRef(false)
    const [token,setToken]=useState('')
    const [chatId,setChatId]=useState('')
    const [recipient,setRecipient]=useState('')
    const [encryptionEnabled,setEncryptionEnabled]=useState(false)
    const [plaintextAcknowledged,setPlaintextAcknowledged]=useState(false)
    const [interval,setInterval]=useState('24')
    const [schedule,setSchedule]=useState(false)
    const [mode,setMode]=useState('direct')
    const [host,setHost]=useState('')
    const [port,setPort]=useState<number|string>(1080)
    const [username,setUsername]=useState('')
    const [password,setPassword]=useState('')
    const [nodeUuid,setNodeUuid]=useState<string|null>(null)
    const [backupId,setBackupId]=useState<string|null>(null)
    const nodes=useGetNodes({rQueryParams:{enabled:!!state && mode==='ssh'}})
    const p=asRecord(state?.proxy)
    const blocked=busy||disabled
    const supportsEncryptionMode=!!state && Object.hasOwn(state,'encryptionEnabled')
    const persistedEncrypted=state?.encryptionEnabled!==false
    const ready=!!state && state.verified===true && (persistedEncrypted?state.ageInstalled===true:state.plaintextAcknowledged===true)
    const actionSet=(action:Action)=>supported.has(action)
    const applyState=(r:Data)=>{
        setState(r);setToken('');setPassword('');setChatId(text(r.chatId));setRecipient(text(r.recipient))
        setInterval(String(r.intervalHours??24));setSchedule(r.scheduleEnabled===true)
        setEncryptionEnabled(r.encryptionEnabled!==false);setPlaintextAcknowledged(r.plaintextAcknowledged===true)
        const proxy=asRecord(r.proxy);setMode(text(proxy.mode)||'direct');setHost(text(proxy.host))
        setPort(typeof proxy.port==='number'?proxy.port:1080);setUsername(text(proxy.username));setNodeUuid(text(proxy.nodeUuid)||null)
    }
    const perform=async(action:Action,payload:Data={},confirm=false)=>{
        if(lock.current||disabled||!actionSet(action))return
        lock.current=true;setBusy(true);setError('');setNotice('')
        try {
            const r=asRecord(await resolveQueuedResult(await executeMaintenance(action,payload,confirm),
                (id,signal)=>executeMaintenance('job.status',{id},false,signal),delay,undefined,900))
            if(r.status!=='ok')throw new Error('Unconfirmed')
            if(Object.hasOwn(r,'tokenConfigured'))applyState(r)
            else {
                setNotice(action==='telegram.send'?(r.encrypted===true?l('Telegram подтвердил отправку зашифрованного файла.','Telegram confirmed encrypted upload.'):l('Telegram подтвердил отправку обычного архива.','Telegram confirmed archive upload.')):l('Соединение с Telegram проверено.','Telegram connection verified.'))
                const status=asRecord(await resolveQueuedResult(await executeMaintenance('telegram.status'),(id,signal)=>executeMaintenance('job.status',{id},false,signal),delay,undefined,900))
                if(status.status==='ok')applyState(status)
            }
        } catch {setError(l('Операция не подтверждена. Проверьте SSH, SOCKS5, токен, Chat ID, age и размер архива. Не повторяйте отправку до проверки чата Telegram.','Operation not confirmed. Check SSH, SOCKS5, token, chat ID, age and backup size. Check the Telegram chat before retrying.'))}
        finally {setToken('');setPassword('');setBusy(false);lock.current=false}
    }
    const confirm=(action:Action,details:string,payload:Data={})=>{
        if(blocked||!actionSet(action))return
        modals.openConfirmModal({title:l('Подтвердите действие','Confirm operation'),children:<Text size="sm">{details}</Text>,
            labels:{confirm:l('Подтвердить','Confirm'),cancel:l('Отмена','Cancel')},
            confirmProps:{color:action==='telegram.proxy.remove'?'red':'teal'},onConfirm:()=>void perform(action,payload,true)})
    }
    if(!actionSet('telegram.status'))return null
    const configuredProxy=p.mode!=='direct'
    const dirtyRecipient=!!token||chatId!==state?.chatId||recipient!==state?.recipient||supportsEncryptionMode&&(encryptionEnabled!==persistedEncrypted||plaintextAcknowledged!==(state?.plaintextAcknowledged===true))
    return <Card withBorder padding="md"><Stack gap="sm">
        <Group justify="space-between"><Title order={4}>{l('Резервные копии в Telegram','Telegram backups')}</Title><Button size="xs" variant="subtle" disabled={blocked} loading={busy} onClick={()=>void perform('telegram.status')}>{l('Обновить','Refresh')}</Button></Group>
        <Alert color="blue">{l('Получатель задаётся явно. Отправка и расписание выключены до подтверждения тестового сообщения. Лимит 48 МиБ; исходный бэкап остаётся на сервере.','Explicit recipient. Sending and scheduling remain disabled until a test message is confirmed. 48 MiB limit; original backup stays on the server.')}</Alert>
        {!state?<Text c="dimmed" size="sm">{l('Нажмите «Обновить» для загрузки настроек.','Click Refresh to load settings.')}</Text>:<>
            <Group gap="xs">
                <Badge color={state.verified===true?'teal':'orange'}>{state.verified===true?l('Получатель проверен','Recipient verified'):l('Получатель не проверен','Recipient not verified')}</Badge>
                {encryptionEnabled&&<Badge color={state.ageInstalled===true?'teal':'orange'}>age {state.ageInstalled===true?l('установлен','installed'):l('не установлен','not installed')}</Badge>}
                {!!state.lastResult&&<Badge color={state.lastResult==='ok'?'teal':'orange'}>{l('Последняя отправка','Last send')}: {state.lastResult==='ok'?'OK':l('Ошибка','Error')} · {fmt(state.lastAt)}</Badge>}
            </Group>
            {encryptionEnabled&&state.ageInstalled!==true&&<Button variant="light" disabled={blocked} onClick={()=>confirm('telegram.age.install',l('Установить только пакет age через apt без удаления или обновления существующих пакетов?','Install only age via apt, without removing or upgrading existing packages?'))}>{l('Установить age','Install age')}</Button>}
            {encryptionEnabled&&<Text size="xs" c="dimmed">{l('Создайте ключ на доверенном ПК: age-keygen -o backup-key.txt. Сохраните приватный файл отдельно от VPS, введите здесь только публичный age1… . Расшифровка: age -d -i backup-key.txt -o backup.tar.gz backup.tar.gz.age','Generate a key on a trusted PC: age-keygen -o backup-key.txt. Keep private key off the VPS, enter only public age1… . Decrypt: age -d -i backup-key.txt -o backup.tar.gz backup.tar.gz.age')}</Text>}
            <PasswordInput autoComplete="new-password" label={l('Токен Telegram-бота','Telegram bot token')} placeholder={state.tokenConfigured?l('Сохранён; пустое поле не изменяет','Saved; leave empty to keep'):undefined} value={token} onChange={e=>{setToken(e.currentTarget.value);setSchedule(false);if(!encryptionEnabled)setPlaintextAcknowledged(false)}} disabled={blocked}/>
            <TextInput label="Chat ID" description={l('Числовой ID личного чата или канала. Добавьте бота и предоставьте право отправки.','Numeric chat/channel ID. Add bot with send permission.')} value={chatId} onChange={e=>{setChatId(e.currentTarget.value);setSchedule(false);if(!encryptionEnabled)setPlaintextAcknowledged(false)}} disabled={blocked}/>
            {supportsEncryptionMode&&<>
                <Switch label={l('Шифрование архива age','Encrypt backup with age')} checked={encryptionEnabled} onChange={e=>{setEncryptionEnabled(e.currentTarget.checked);setPlaintextAcknowledged(false);setSchedule(false)}} disabled={blocked}/>
                {!encryptionEnabled&&<Alert color="orange">{l('Без шифрования архив содержит данные пользователей и секреты панели. Получивший файл сможет прочитать их. Используйте только доверенный закрытый чат.','Without encryption the archive contains user data and panel secrets. Anyone with the file can read them. Use only a trusted, private chat.')}
                    <Checkbox mt="sm" checked={plaintextAcknowledged} onChange={e=>{setPlaintextAcknowledged(e.currentTarget.checked);setSchedule(false)}} disabled={blocked} label={l('Понимаю риск открытой отправки в указанный чат','I accept the risk of sending an unencrypted archive to this chat')}/>
                </Alert>}
            </>}
            {encryptionEnabled&&<TextInput label={l('Публичный ключ age','Public age recipient')} value={recipient} onChange={e=>{setRecipient(e.currentTarget.value);setSchedule(false)}} disabled={blocked}/>}
            <Select label={l('Интервал отправки','Delivery interval')} data={[6,12,24,48,168].map(x=>({value:String(x),label:String(x)+' '+l('ч','h')}))} value={interval} onChange={v=>v&&setInterval(v)} disabled={blocked}/>
            <Checkbox label={l('Автоматически создавать и отправлять бэкап','Automatically create and send backups')} checked={schedule} onChange={e=>setSchedule(e.currentTarget.checked)} disabled={blocked||dirtyRecipient||!ready}/>
            {state.scheduleEnabled===true&&<Text size="sm">{l('Следующая отправка','Next delivery')}: {fmt(state.nextAt)}</Text>}
            <Group wrap="wrap">
                <Button disabled={blocked||(!token&&!state.tokenConfigured)||!chatId||(encryptionEnabled?!recipient:!plaintextAcknowledged)} onClick={()=>confirm('telegram.configure',encryptionEnabled?l('Сохранить настройки отправки в чат '+chatId+'? Изменение получателя отключает расписание.','Save delivery settings for chat '+chatId+'? Recipient changes disable scheduling.'):l('Сохранить настройки ОТКРЫТОЙ отправки в чат '+chatId+'? Архив содержит секреты панели. Смена режима требует нового теста.','Save UNENCRYPTED delivery settings for chat '+chatId+'? Archive contains panel secrets. Mode changes require another test.'),{token:token||null,chatId,recipient,intervalHours:Number(interval),scheduleEnabled:schedule&&!dirtyRecipient,...(supportsEncryptionMode?{encryptionEnabled,plaintextAcknowledged:!encryptionEnabled&&plaintextAcknowledged}:{})})}>{l('Сохранить настройки','Save settings')}</Button>
                <Button variant="light" disabled={blocked||!state.tokenConfigured||(persistedEncrypted&&!state.ageInstalled)||(!persistedEncrypted&&!state.plaintextAcknowledged)||dirtyRecipient||!!token} onClick={()=>confirm('telegram.test',l('Отправить безобидное тестовое сообщение в сохранённый чат '+text(state.chatId)+'? Архив не передаётся.','Send a harmless test message to saved chat '+text(state.chatId)+'? No archive is sent.'))}>{l('Отправить тест','Send test')}</Button>
            </Group>
            <Select searchable clearable label={l('Выбрать готовый бэкап (или создать новый)','Choose existing backup (or create new)')} data={asRows(backups).filter(r=>isBackupId(r.id)).map(r=>({value:String(r.id),label:String(r.id)}))} value={backupId} onChange={setBackupId} disabled={blocked}/>
            <Button disabled={blocked||!ready||dirtyRecipient} color="teal" onClick={()=>confirm('telegram.send',persistedEncrypted?l('Отправить age-зашифрованный '+(backupId??'новый архив')+' в чат '+text(state.chatId)+'?','Send age-encrypted '+(backupId??'new backup')+' to chat '+text(state.chatId)+'?'):l('Отправить архив БЕЗ ШИФРОВАНИЯ в чат '+text(state.chatId)+'? Файл содержит данные и секреты панели.','Send UNENCRYPTED archive to chat '+text(state.chatId)+'? It contains panel data and secrets.'),{backupId})}>{backupId?l('Отправить архив','Send backup'):l('Создать и отправить','Create and send')}</Button>
            <Card withBorder><Stack gap="sm">
                <Group justify="space-between"><Title order={5}>{l('SOCKS5 для Telegram','Telegram SOCKS5')}</Title><Badge color={p.enabled===true?'teal':'gray'}>{p.enabled===true?l('Запущен / готов','Enabled / ready'):l('Остановлен','Stopped')}</Badge></Group>
                <Alert color="blue">{l('Выделенный прокси только для Telegram API. SSH-вариант создаёт временный SOCKS5 на 127.0.0.1 с одноразовым паролем, удалённая нода и её firewall не меняются. Запуск проверяет TLS; удаление снимает только конфигурацию этого прокси.','Dedicated Telegram-only proxy. SSH mode creates a temporary SOCKS5 on 127.0.0.1 with a one-time password; remote node and firewall are unchanged. Start verifies TLS; removal deletes only this configuration.')}</Alert>
                <Select label={l('Режим подключения','Connection mode')} data={[{value:'direct',label:l('Напрямую','Direct')},{value:'external',label:l('Внешний SOCKS5 (IPv4)','External SOCKS5 (IPv4)')},{value:'ssh',label:l('Создать через SSH ноду','Create via SSH node')}]} value={mode} onChange={v=>{if(v){setMode(v);setPassword('')}}} disabled={blocked}/>
                {mode==='external'&&<>
                    <TextInput label={l('IPv4 прокси','Proxy IPv4')} value={host} onChange={e=>setHost(e.currentTarget.value)} disabled={blocked}/>
                    <NumberInput label={l('Порт','Port')} min={1} max={65535} value={port} onChange={setPort} disabled={blocked}/>
                    <TextInput label={l('Логин (если требуется)','Username (optional)')} value={username} onChange={e=>setUsername(e.currentTarget.value)} disabled={blocked}/>
                    <PasswordInput autoComplete="new-password" label={l('Пароль прокси','Proxy password')} placeholder={p.passwordConfigured?l('Сохранён, пустое поле оставляет его','Saved; leave blank to keep'):undefined} value={password} onChange={e=>setPassword(e.currentTarget.value)} disabled={blocked}/>
                </>}
                {mode==='ssh'&&<Select searchable label={l('Нода с настроенным и проверенным SSH','Node with verified SSH')} data={(nodes.data??[]).filter(n=>n.isConnected&&!n.isDisabled).map(n=>({value:n.uuid,label:n.name}))} value={nodeUuid} onChange={setNodeUuid} disabled={blocked||nodes.isPending}/>}
                <Group wrap="wrap">
                    <Button disabled={blocked||(mode==='external'&&(!host||typeof port!=='number'))||(mode==='ssh'&&!nodeUuid)} onClick={()=>confirm('telegram.proxy.save',l('Создать/сохранить конфигурацию SOCKS5 для Telegram? Прежняя конфигурация будет остановлена, расписание отключено.','Create/save Telegram SOCKS5 profile? Old configuration and delivery schedule will be stopped.'),{mode,host:mode==='external'?host:'',port:mode==='external'?Number(port):1080,username:mode==='external'?username:'',password:mode==='external'?(password||null):'',nodeUuid:mode==='ssh'?(nodeUuid||''):''})}>{l('Создать / сохранить','Create / save')}</Button>
                    <Button variant="light" disabled={blocked||!configuredProxy||p.enabled===true} onClick={()=>confirm('telegram.proxy.start',l('Запустить сохранённый SOCKS5 и проверить TLS Telegram?','Enable saved SOCKS5 and verify Telegram TLS?'))}>{l('Запустить','Start')}</Button>
                    <Button variant="light" disabled={blocked||!configuredProxy||p.enabled!==true} onClick={()=>confirm('telegram.proxy.stop',l('Остановить прокси и отключить автоотправку?','Stop proxy and disable scheduled delivery?'))}>{l('Остановить','Stop')}</Button>
                    <Button variant="light" disabled={blocked||configuredProxy&&p.enabled!==true} onClick={()=>confirm('telegram.proxy.test',l('Проверить только TLS-соединение с Telegram по сохранённому маршруту?','Test only Telegram TLS over the saved route?'))}>{l('Проверить','Test')}</Button>
                    <Button color="red" variant="light" disabled={blocked||!configuredProxy} onClick={()=>confirm('telegram.proxy.remove',l('Удалить управляемый SOCKS5 и его данные доступа? Остальные прокси и ноды не затрагиваются.','Remove the managed SOCKS5 and its credentials? Other proxies and nodes are unaffected.'))}>{l('Удалить','Remove')}</Button>
                </Group>
            </Stack></Card>
        </>}
        {notice&&<Alert color="teal">{notice}</Alert>}{error&&<Alert color="red">{error}</Alert>}
    </Stack></Card>
}
