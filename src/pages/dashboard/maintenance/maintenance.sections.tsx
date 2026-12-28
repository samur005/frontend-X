import { Alert, Badge, Button, Card, Group, NumberInput, SimpleGrid, Stack, Switch, Text, Title } from '@mantine/core'
import { useState } from 'react'
import { TbAlertCircle, TbCloudDownload, TbPlayerPlay, TbRefresh, TbTrash } from 'react-icons/tb'
import type { ReactNode } from 'react'
import { CertificateWizardFeature } from '@features/ui/dashboard/certificates/certificate-wizard.feature'
import { BackupRestoreFeature } from '@features/ui/dashboard/backup-restore/backup-restore.feature'
import { TelegramBackupFeature } from '@features/ui/dashboard/telegram-backup/telegram-backup.feature'
import type { TextKey, Translate } from './maintenance.locales'
import { NetbirdSetupFeature } from './netbird-setup.feature'
import { asRecord, asRows, automationPayload, componentRestartPayload, formatSize, isBackupId, isValidRetention, safeLabel, type Action, type Data, type Operation, type Section } from './maintenance.model'

const statusKeys: Record<string, TextKey> = {
    ok:'ok', online:'online', offline:'offline', not_installed:'notInstalled', healthy:'healthyState', unhealthy:'unhealthy', running:'running', stopped:'stopped', reachable:'reachable', unreachable:'unreachable', skipped:'skipped', warning:'warning', failed:'failed', success:'passed', succeeded:'passed', manual_required:'manualRequired', not_checked:'notChecked', missing:'missing', expires_soon:'expiresSoon', expired:'expired', valid:'valid', verified:'verified', unverified:'unverified', 'server-certificate':'verified', present:'present', absent:'absent', unavailable:'inaccessible', unknown:'unknown', disabled:'disabled', enabled:'enabled', scheduled:'scheduled', partial:'partial', api:'apiMode', basic:'basicMode', error:'error', expiring:'expiresSoon', exited:'stopped', restart:'restart', restarted:'restart', die:'stopped', start:'running'
}
const textValue = (value: unknown) => safeLabel(value) || '—'
const yesNo = (value: unknown, t: Translate) => value === true ? t('yes') : value === false ? t('no') : t('unknown')
function statusText(value:unknown,t:Translate) { if(typeof value==='boolean') return yesNo(value,t); if(typeof value==='string' && Object.hasOwn(statusKeys,value)) return t(statusKeys[value]); return t('unknown') }
function dateValue(value: unknown): string { if(typeof value!=='string' || value.length>50 || !/^\d{4}-\d{2}-\d{2}[T ]/.test(value)) return '—'; const date=new Date(value); return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString() }
function Status({value,t}:{value:unknown;t:Translate}) {
    const good = value===true || ['ok','healthy','online','running','reachable','valid','success','succeeded','verified','server-certificate','enabled'].includes(String(value))
    const bad = value===false || ['unhealthy','offline','unreachable','failed','expired','unavailable'].includes(String(value))
    return <Badge variant="light" color={good?'teal':bad?'red':'gray'}>{statusText(value,t)}</Badge>
}
function Heading({children}:{children:ReactNode}) {return <Title order={5}>{children}</Title>}
function Facts({facts}:{facts:[string,ReactNode][]}) {return <SimpleGrid cols={{base:1,sm:2,lg:3}} spacing="xs">{facts.map(([label,value])=><Card key={label} withBorder padding="sm" radius="md"><Text c="dimmed" size="xs">{label}</Text><Text component="div" fw={600} size="sm" style={{overflowWrap:'anywhere'}}>{value}</Text></Card>)}</SimpleGrid>}
function RowCard({title,extra,children}:{title:string;extra?:ReactNode;children:ReactNode}) {return <Card withBorder padding="md" radius="md"><Stack gap="sm"><Group justify="space-between" align="start" wrap="wrap"><Text fw={600} style={{overflowWrap:'anywhere'}}>{title}</Text>{extra}</Group>{children}</Stack></Card>}
function Empty({t,backup=false}:{t:Translate;backup?:boolean}){return <Text c="dimmed" size="sm">{t(backup?'emptyBackups':'noInfo')}</Text>}
function Info({children}:{children:ReactNode}){return <Alert icon={<TbAlertCircle size={18}/>} variant="light" color="blue">{children}</Alert>}

export interface PanelProps { section:Section; data:Data; supported:Set<Action>; busy:boolean; t:Translate; perform:(action:Operation,payload?:Data)=>void; download:(id:string)=>void }
type BaseProps=Omit<PanelProps,'section'>

function Components({data,supported,busy,t,perform}:BaseProps){
    const rows=asRows(data.components)
    const events=asRows(data.events)
    return <Stack gap="md">
        <Info>{t('restartNote')}</Info>
        <Group><Status value={data.status} t={t}/>{data.checkedAt!=null&&<Text size="sm" c="dimmed">{t('checkedAt')}: {dateValue(data.checkedAt)}</Text>}</Group>
        <SimpleGrid cols={{base:1,lg:2}} spacing="sm">{rows.map((row,i)=>{const restart=componentRestartPayload(row);return <RowCard key={String(row.id??i)} title={textValue(row.name)} extra={<Status value={row.status} t={t}/>}>
                <Facts facts={[[t('image'),textValue(row.image)],[t('health'),<Status value={row.health} t={t}/>],[t('restarts'),textValue(row.restartCount)],[t('autoheal'),yesNo(row.autohealAllowed,t)]]}/>
                {restart&&supported.has('components.restart')&&<Button color="orange" size="xs" variant="light" leftSection={<TbRefresh/>} disabled={busy} onClick={()=>perform('components.restart',restart)}>{t('restart')}</Button>}
            </RowCard>})}</SimpleGrid>
        {!rows.length&&<Empty t={t}/>}
        {!!events.length&&<Stack gap="xs"><Heading>{t('events')}</Heading>{events.map((event,i)=><Card key={i} padding="sm" withBorder><Group justify="space-between"><Text fw={500} size="sm">{textValue(event.name)}</Text><Text size="sm">{statusText(event.action,t)}</Text><Text c="dimmed" size="xs">{dateValue(event.at)}</Text></Group></Card>)}</Stack>}
    </Stack>
}
function Backups({data,supported,busy,t,perform,download}:BaseProps){
    const [keep,setKeep]=useState<number|string>(7)
    const rows=asRows(data.backups)
    return <Stack gap="md"><Info>{t('backupsNote')}</Info>
        <BackupRestoreFeature supported={supported} backups={rows} disabled={busy}/>
        <TelegramBackupFeature supported={supported} backups={rows} disabled={busy}/>
        <Facts facts={[[t('state'),<Status value={data.status} t={t}/>],[t('totalSize'),formatSize(data.totalBytes)],[t('freeSpace'),formatSize(data.freeBytes)]]}/>
        <Card withBorder padding="md"><Group align="end" gap="sm" wrap="wrap">
            {supported.has('backup.create')&&<Button leftSection={<TbPlayerPlay/>} disabled={busy} onClick={()=>perform('backup.create')}>{t('create')}</Button>}
            {supported.has('backup.prune')&&<><NumberInput label={t('keep')} value={keep} onChange={setKeep} min={1} max={90} allowDecimal={false} w={180}/><Button color="red" variant="light" disabled={busy||!isValidRetention(keep)||rows.length<=Number(keep)} leftSection={<TbTrash/>} onClick={()=>{if(isValidRetention(keep))perform('backup.prune',{keep})}}>{t('prune')}</Button></>}
        </Group></Card>
        {!rows.length&&<Empty t={t} backup/>}
        {rows.map((row,i)=><RowCard key={isBackupId(row.id)?row.id:i} title={isBackupId(row.id)?row.id:t('unknown')} extra={isBackupId(row.id)?<Button color="teal" variant="light" size="xs" leftSection={<TbCloudDownload/>} disabled={busy} onClick={()=>{if(isBackupId(row.id))download(row.id)}}>{t('download')}</Button>:<Text size="xs" c="dimmed">{t('noDownload')}</Text>}>
            <Facts facts={[[t('size'),formatSize(row.sizeBytes)],[t('created'),dateValue(row.createdAt)]]}/>
            {typeof row.sha256==='string'&&/^[a-f0-9]{64}$/.test(row.sha256)&&<Text c="dimmed" size="xs" style={{overflowWrap:'anywhere'}}>{t('checksum')}: {row.sha256}</Text>}
        </RowCard>)}
    </Stack>
}
function Checker({data,supported,busy,t,perform}:BaseProps){return <Stack gap="md"><Info>{t('checkerNote')}</Info><Facts facts={[[t('state'),<Status value={data.status} t={t}/>],[t('installed'),yesNo(data.installed,t)],[t('healthy'),<Status value={data.healthy} t={t}/>],[t('checkedAt'),dateValue(data.checkedAt)],[t('lastResultAt'),dateValue(data.lastResultAt)],[t('total'),textValue(data.total)],[t('available'),textValue(data.available)],[t('inaccessible'),textValue(data.unavailable)],[t('unknown'),textValue(data.unknown)],[t('source'),data.source==='scheduled'?t('scheduled'):t('unknown')]]}/>{data.installed===false&&<Info>{t('setupChecker')}</Info>}{supported.has('checker.check')&&<Button disabled={busy} variant="light" leftSection={<TbRefresh/>} onClick={()=>perform('checker.check')}>{t('check')}</Button>}</Stack>}
function Netbird({data,supported,busy,t,perform}:BaseProps){
 const peers=asRecord(data.peerSummary), rows=asRows(data.nodes)
 const pathFacts=(path:unknown):[string,ReactNode][]=>{const p=asRecord(path); return [[t('reachability'),<Status value={p.tcp} t={t}/>],[t('tls'),<Status value={p.tls} t={t}/>]]}
 return <Stack gap="md"><Info>{t('netbirdNote')}</Info><NetbirdSetupFeature supported={supported} disabled={busy}/><Facts facts={[[t('installed'),yesNo(data.installed,t)],[t('installedVersion'),textValue(data.version)],[t('management'),<Status value={data.managementConnected} t={t}/>],[t('signal'),<Status value={data.signalConnected} t={t}/>],[t('overlay'),textValue(data.overlayAddress)],[t('mode'),statusText(data.mode,t)],[t('peers'),`${textValue(peers.connected)} / ${textValue(peers.total)}`],[t('direct'),textValue(peers.direct)],[t('relayed'),textValue(peers.relayed)]]}/>
 <Group wrap="wrap">{supported.has('netbird.check')&&<Button disabled={busy} leftSection={<TbRefresh/>} onClick={()=>perform('netbird.check')}>{t('check')}</Button>}{supported.has('netbird.join')&&<Button disabled={busy} variant="light" onClick={()=>perform('netbird.join')}>{t('join')}</Button>}{supported.has('netbird.migrate')&&<Button disabled={busy} variant="light" onClick={()=>perform('netbird.migrate')}>{t('migrate')}</Button>}</Group>
 <Heading>{t('nodes')}</Heading>{!rows.length&&<Empty t={t}/>}{rows.map((row,i)=>{const paths=asRecord(row.paths);return <RowCard key={String(row.uuid??i)} title={textValue(row.name)} extra={<Status value={row.connected} t={t}/>}><Facts facts={[[t('nodeAddress'),textValue(row.address)],[t('overlay'),textValue(row.overlayAddress)],[t('port'),textValue(row.port)]]}/>{Object.keys(paths).length>0&&<SimpleGrid cols={{base:1,sm:2}}><Stack gap="xs"><Heading>{t('publicPath')}</Heading><Facts facts={pathFacts(paths.public)}/></Stack><Stack gap="xs"><Heading>{t('overlayPath')}</Heading><Facts facts={pathFacts(paths.overlay)}/></Stack></SimpleGrid>}{Array.isArray(row.blockers)&&row.blockers.length>0&&<Text size="sm" c="orange">{t('warnings')}: {row.blockers.length}</Text>}</RowCard>})}
 {Array.isArray(data.warnings)&&data.warnings.length>0&&<Alert color="orange" variant="light">{t('warnings')}: {data.warnings.length}</Alert>}
 </Stack>
}
function Ipv6({data,t}:BaseProps){
 const addresses=asRows(data.addresses), routes=asRows(data.defaultRoutes)
 return <Stack gap="md"><Info>{t('ipv6Note')}</Info><Facts facts={[[t('state'),<Status value={data.status} t={t}/>],[t('enabled'),yesNo(data.enabled,t)],[t('reachability'),t('reachabilityNotChecked')]]}/><Heading>{t('localAddresses')}</Heading>
 {addresses.length?addresses.map((row,i)=><Facts key={i} facts={[[t('interface'),textValue(row.interface)],[t('address'),`${textValue(row.address)}${typeof row.prefixLength==='number'?`/${row.prefixLength}`:''}`]]}/>):<Empty t={t}/>}
 <Heading>{t('routes')}</Heading>{routes.length?routes.map((row,i)=><Facts key={i} facts={[[t('interface'),textValue(row.interface)],[t('gateway'),textValue(row.gateway)]]}/>):<Empty t={t}/>}
 </Stack>
}
function Certificates({data,supported,busy,t,perform}:BaseProps){const rows=asRows(data.certificates); const timer=asRecord(data.renewalTimer); const timers=Array.isArray(timer.active) ? timer.active.filter(value=>value==='certbot.timer'||value==='snap.certbot.renew.timer').join(', ') : ''
 return <Stack gap="md"><Info>{t('certNote')}</Info><Facts facts={[[t('state'),<Status value={data.status} t={t}/>],[t('activeTimers'),timers||'—'],[t('cronRenewal'),yesNo(timer.cronConfigured,t)]]}/>{!rows.length&&<Empty t={t}/>} {rows.map((row,i)=><RowCard key={i} title={textValue(row.name)} extra={<Status value={row.status} t={t}/>}><Facts facts={[[t('expires'),dateValue(row.expiresAt)],[t('days'),textValue(row.daysRemaining)],[t('renewal'),yesNo(row.renewalConfigured,t)]]}/></RowCard>)}<CertificateWizardFeature supported={supported} disabled={busy}/>{!supported.has('certificates.apply')&&supported.has('certificates.renew')&&<Button disabled={busy} variant="light" onClick={()=>perform('certificates.renew')}>{t('renew')}</Button>}</Stack>
}
function Updates({data,supported,busy,t,perform}:BaseProps){const rows=asRows(data.components)
 return <Stack gap="md"><Info>{t('updateNote')}</Info><Facts facts={[[t('state'),<Status value={data.status} t={t}/>],[t('installedVersion'),textValue(data.installedVersion)],[t('remoteVersion'),textValue(data.remoteVersion)],[t('updateAvailable'),yesNo(data.updateAvailable,t)]]}/><Group wrap="wrap">{supported.has('updates.check')&&<Button disabled={busy} leftSection={<TbRefresh/>} onClick={()=>perform('updates.check')}>{t('checkUpdates')}</Button>}{supported.has('updates.apply')&&<Button disabled={busy} variant="light" onClick={()=>perform('updates.apply')}>{t('applyUpdates')}</Button>}</Group><Heading>{t('components')}</Heading>{rows.map((row,i)=><RowCard key={i} title={textValue(row.name)}><Facts facts={[[t('image'),textValue(row.image)]]}/></RowCard>)}</Stack>
}
function Automation({data,supported,busy,t,perform}:BaseProps){const rows=asRows(data.tasks)
 const interval=(v:unknown)=>typeof v!=='number'||v<=0?t('unknown'):v%3600===0?`${v/3600} ${t('hours')}`:v%60===0?`${v/60} ${t('minutes')}`:`${v} ${t('seconds')}`
 return <Stack gap="md"><Info>{t('autoNote')}</Info>{!rows.length&&<Empty t={t}/>} {rows.map((row,i)=>{const payload=automationPayload(row,row.enabled!==true);const result=asRecord(row.lastResult);const lastState=typeof row.lastResult==='string'?row.lastResult:result.status??result.state??(row.error?'failed':null);return <RowCard key={i} title={payload?t(payload.name):t('unknown')} extra={<Switch checked={row.enabled===true} aria-label={payload?t(payload.name):t('unknown')} label={t(row.enabled===true?'enabled':'disabled')} disabled={!payload||busy||!supported.has('automation.update')} onChange={e=>{const update=automationPayload(row,e.currentTarget.checked);if(update)perform('automation.update',update)}}/>}><Facts facts={[[t('interval'),interval(row.intervalSeconds)],[t('lastRun'),row.lastRun?dateValue(row.lastRun):t('never')],[t('lastResult'),lastState?<Status value={lastState} t={t}/>:row.lastRun?t('unknown'):t('never')]]}/></RowCard>})}</Stack>
}
const sectionsMap={components:Components,backups:Backups,checker:Checker,netbird:Netbird,ipv6:Ipv6,certificates:Certificates,updates:Updates,automation:Automation}
export function MaintenanceSection({section,...props}:PanelProps) {const Component=sectionsMap[section];return <Component {...props}/>}
