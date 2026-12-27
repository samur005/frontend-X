import assert from 'node:assert/strict'
import test from 'node:test'
import { asRecord, automationPayload, backupDownloadPath, componentRestartPayload, formatSize, isBackupId, isManualResult, isValidRetention, parseCapabilities, parseJob, parseSection, resolveQueuedResult, sections, statusActions } from '../src/pages/dashboard/maintenance/maintenance.model.ts'
import { getMaintenanceText } from '../src/pages/dashboard/maintenance/maintenance.locales.ts'

test('all eight sections have route-safe status actions', () => {
    assert.equal(sections.length, 8)
    assert.equal(new Set(Object.values(statusActions)).size, 8)
    for (const section of sections) assert.equal(parseSection(section),section)
    for (const bad of [null,'','../admin','constructor','components.restart']) assert.equal(parseSection(bad),'components')
})
test('unsupported service actions are never enabled', () => {
    const actions=parseCapabilities({supportedActions:['capabilities','backup.create','anything','../../script','components.autoheal',7]})
    assert.deepEqual([...actions],['capabilities','backup.create'])
    assert.equal(parseCapabilities({supportedActions:'backup.create'}).size,0)
    assert.equal(parseCapabilities(null).size,0)
})
test('download route accepts only exact managed archive names', () => {
    const good='rwx-20261227T122344Z-a1b2c3d4e5f6.tar.gz'
    assert(isBackupId(good));assert.equal(backupDownloadPath(good),`/api/maintenance/download/${good}`)
    for (const bad of [null,42,'../'+good,'/etc/shadow',good+'?token=x',good+'\n','rwx-1-f.tar.gz','rwx-20261227T122344Z-A1B2C3D4E5F6.tar.gz','%2e%2e']) assert.equal(backupDownloadPath(bad),null)
})
test('restart carries immutable id and only explicitly eligible component', () => {
    const base={name:'remnawave-subscription-page',id:'ab'.repeat(32),restartAllowed:true}
    assert.deepEqual(componentRestartPayload(base),{name:base.name,id:base.id})
    for (const change of [{restartAllowed:false},{id:'a'},{name:'; rm -rf /'},{id:null},{name:''}]) assert.equal(componentRestartPayload({...base,...change}),null)
})
test('automation update requires known task and explicit boolean previous state', () => {
    assert.deepEqual(automationPayload({name:'backup_daily',enabled:false},true),{name:'backup_daily',enabled:true})
    assert.equal(automationPayload({name:'routing-failover',enabled:true},false),null)
    assert.equal(automationPayload({name:'backup_daily',enabled:'false'},true),null)
    for (const bad of [0,91,7.5,'7',null]) assert(!isValidRetention(bad))
    for (const good of [1,7,90]) assert(isValidRetention(good))
})
test('job result and manual status are explicit rather than presumed success', () => {
    assert.deepEqual(parseJob({state:'queued'}),{state:'queued',result:undefined})
    assert.deepEqual(parseJob({state:'succeeded',result:{manualRequired:true}}),{state:'succeeded',result:{manualRequired:true}})
    assert.equal(parseJob({state:'unknown'}),null)
    assert.equal(isManualResult({status:'manual_required'}),true)
    assert.equal(isManualResult({manualRequired:true}),true)
    assert.equal(isManualResult('manual_required'),false)
    assert.deepEqual(asRecord([]),{})
    assert.equal(formatSize(1024),'1.0 KiB')
    assert.equal(formatSize(-1),'—')
})
test('RU, EN and fallback translations are present for all maintenance sections', () => {
    for (const key of sections) {assert(getMaintenanceText('ru-RU')(key));assert(getMaintenanceText('en')(key));assert.equal(getMaintenanceText('fr')(key),getMaintenanceText('en')(key))}
    assert.equal(getMaintenanceText('ru-RU')('title'),'Обслуживание')
    assert.equal(getMaintenanceText('en')('title'),'Maintenance')
})

test('read-only status polls a queued daemon job until success and never resubmits action', async()=>{
 const id='aa'.repeat(16); let count=0; let waits=0;
 const value=await resolveQueuedResult({jobId:id},async value=>{assert.equal(value,id);count++;return count<3?{state:count===1?'queued':'running'}:{state:'succeeded',result:{components:[{name:'x'}]}}},async()=>{waits++})
 assert.deepEqual(value,{components:[{name:'x'}]});assert.equal(count,3);assert.equal(waits,3)
 assert.deepEqual(await resolveQueuedResult({tasks:[]},async()=>{throw new Error('Unexpected poll')},async()=>{}),{tasks:[]})
})
test('status polling fails on invalid job, failure, timeout or abortion',async()=>{
 const initial={jobId:'bb'.repeat(16)}
 await assert.rejects(resolveQueuedResult({jobId:'../../'},async()=>({}),async()=>{}))
 await assert.rejects(resolveQueuedResult(initial,async()=>({state:'failed'}),async()=>{}))
 await assert.rejects(resolveQueuedResult(initial,async()=>({state:'running'}),async()=>{},undefined,2))
 const controller=new AbortController();let called=false
 await assert.rejects(resolveQueuedResult(initial,async()=>{called=true;return {}},async()=>{controller.abort()},controller.signal));assert.equal(called,false)
})
