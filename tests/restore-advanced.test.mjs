import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { parseCapabilities,restoreApplyPayload,parsePendingRestore,restoreStatusMatches,canClearPendingRestore,restoreRecoveryPayload } from '../src/pages/dashboard/maintenance/maintenance.model.ts'
const backupId='rwx-20261227T115000Z-001122334455.tar.gz',restorePlanId='a'.repeat(16),sha256='b'.repeat(64)
const verified={status:'ok',backupId,restorePlanId,sha256,archiveSha256Verified:true,manifestValid:true,tocListed:true,samePostgresMajor:true,sameConfigDatabaseCandidate:true,restoreRehearsed:true,applyEnabled:true}
test('default read-only capabilities and cache prerequisite plan; apply needs host-advertised capability and every verification flag',()=>{
    const readonly=parseCapabilities({supportedActions:['backup.restore.status','backup.restore.plan','backup.restore.cache.plan']})
    assert.deepEqual([...readonly],['backup.restore.status','backup.restore.plan','backup.restore.cache.plan'])
    assert.equal(restoreApplyPayload(readonly,verified,backupId),null)
    const future=parseCapabilities({supportedActions:['backup.restore.apply','backup.restore.recover','shell.exec']})
    assert.deepEqual([...future],['backup.restore.apply','backup.restore.recover'])
    assert.deepEqual(restoreApplyPayload(future,verified,backupId),{backupId,sha256,restorePlanId})
    for(const key of ['archiveSha256Verified','manifestValid','tocListed','samePostgresMajor','sameConfigDatabaseCandidate','restoreRehearsed','applyEnabled'])
        assert.equal(restoreApplyPayload(future,{...verified,[key]:false},backupId),null)
    assert.equal(restoreApplyPayload(future,{...verified,sha256:sha256+'\n'},backupId),null)
    assert.equal(restoreApplyPayload(future,{...verified,restorePlanId:'../bad'},backupId),null)
    assert.equal(restoreApplyPayload(future,verified,'rwx-20261227T115000Z-111122334455.tar.gz'),null)
})
test('pending restore identifiers correlate across reconnect; unknown or running operations cannot be cleared',()=>{
    const pending=parsePendingRestore({backupId,restorePlanId})
    assert.deepEqual(pending,{backupId,restorePlanId})
    assert.equal(parsePendingRestore({backupId,restorePlanId:'../../secret'}),null)
    assert.equal(parsePendingRestore({backupId,restorePlanId,sha256}),null)
    assert.equal(restoreStatusMatches({backupId,restorePlanId},pending),true)
    assert.equal(restoreStatusMatches({backupId,restorePlanId:'c'.repeat(16)},pending),false)
    assert.equal(canClearPendingRestore({backupId,restorePlanId,lastRestorePhase:'completed',recoveryRequired:false},pending),true)
    for(const phase of ['queued','starting','preparing_input','submission_unknown','plan_not_submitted','app_start_intent','recovery_required'])
        assert.equal(canClearPendingRestore({backupId,restorePlanId,lastRestorePhase:phase,recoveryRequired:false},pending),false)
    assert.equal(canClearPendingRestore({backupId,restorePlanId,lastRestorePhase:'completed',jobState:'running'},pending),false)
    assert.equal(canClearPendingRestore({backupId,restorePlanId,lastRestorePhase:'rolled_back',reason:'possible_external_writes_manual_review'},pending),false)
})
test('recovery targets only exact active unfinished operation and refuses unknown external writes or live job',()=>{
    const support=parseCapabilities({supportedActions:['backup.restore.recover']})
    const status={restorePlanId,activeOperation:true,recoveryRequired:true,lastRestorePhase:'recovery_required'}
    assert.deepEqual(restoreRecoveryPayload(support,status),{restorePlanId})
    assert.equal(restoreRecoveryPayload(new Set(),status),null)
    assert.equal(restoreRecoveryPayload(support,{...status,activeOperation:false}),null)
    assert.equal(restoreRecoveryPayload(support,{...status,jobState:'running'}),null)
    assert.equal(restoreRecoveryPayload(support,{...status,reason:'possible_external_writes_manual_review'}),null)
})
test('restore wizard is available alongside Telegram',()=>{
    const page=readFileSync(new URL('../src/pages/dashboard/maintenance/maintenance.sections.tsx',import.meta.url),'utf8')
    assert.match(page,/<BackupRestoreFeature supported=/)
    assert.match(page,/<TelegramBackupFeature supported=/)
})
