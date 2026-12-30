import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { buildPanelIpMigrationPlan, formatMigrationTarget, migrationHealth, migrationScope, parsePanelIpv4 } from '../src/pages/dashboard/advanced/panel-ip-migration.model.ts'

const oldIp = '192.0.2.10'
const newIp = '198.51.100.20'
const node = (overrides = {}) => ({
    uuid: 'registered-a', name: 'Japan', address: 'node.example.test', port: 2222,
    isConnected: true, isConnecting: false, isDisabled: false, hasProxy: false, ...overrides
})

test('only unicast dotted decimal single IPv4 addresses can form a /32 plan', () => {
    for (const address of [oldIp, newIp, '10.20.30.40', '172.16.0.1']) assert.equal(parsePanelIpv4(address), address)
    for (const address of [null, 123, '', '*', '0.0.0.0', '127.0.0.1', '169.254.1.1', '224.1.2.3', '255.255.255.255',
        '192.168.01.2','256.0.0.1', '192.0.2', '::1', oldIp+'/32', oldIp+'/0', '0.0.0.0/0',
        '1.2.3.4;echo no', 'https://1.2.3.4', '1.2.3.4:2222', '1.2.3.4,1.2.3.5']) assert.equal(parsePanelIpv4(address), null)
    assert.equal(buildPanelIpMigrationPlan(oldIp, oldIp, ['registered-a'], [node()]).error,'same-ip')
    assert.equal(buildPanelIpMigrationPlan(oldIp+'/32', newIp, ['registered-a'], [node()]).error,'old-ip')
    assert.equal(buildPanelIpMigrationPlan(oldIp, newIp+'/24', ['registered-a'], [node()]).error,'new-ip')
})

test('plan covers only selected current registered nodes and preserves each configured target port', () => {
    const rows = [node(), node({uuid:'registered-b', name:'Second',address:'203.0.113.12',port:23456,isConnected:false})]
    const plan = buildPanelIpMigrationPlan(oldIp,newIp,['registered-b'],rows)
    assert.equal(plan.ok,true)
    assert.deepEqual(plan.targets.map(target => [target.uuid,target.address,target.port,target.health,target.review]),
        [['registered-b','203.0.113.12',23456,'offline',null]])
    assert.equal(plan.oldSource,oldIp+'/32')
    assert.equal(plan.newSource,newIp+'/32')
    for (const selection of [[],['unknown'],['registered-a','unknown'],['registered-a','registered-a']]) {
        assert.deepEqual(buildPanelIpMigrationPlan(oldIp,newIp,selection,rows),{ok:false,error:'selection'})
    }
    assert.equal(buildPanelIpMigrationPlan(oldIp,newIp,['registered-a'],[node(),node()]).error,'selection')
    assert.equal(buildPanelIpMigrationPlan(oldIp,newIp,['registered-a'],undefined).error,'selection')
})

test('proxy, IPv6, malformed or missing port, disabled node require separate review without guessed ports', () => {
    for (const [changes,reason] of [
        [{hasProxy:true},'proxy'],
        [{isDisabled:true},'disabled'],
        [{address:'[2001:db8::1]'},'address'],
        [{address:'300.1.1.1'},'address'],
        [{address:'node.local:2222'},'address'],
        [{address:'https://node.example.test'},'address'],
        [{port:null},'port'],
        [{port:0},'port'],
        [{port:65536},'port'],
    ]) assert.equal(formatMigrationTarget(node(changes)).review,reason)
    assert.equal(formatMigrationTarget(node({port:null})).port,null)
    assert.equal(migrationHealth(node({isConnected:true,isConnecting:true})),'connecting')
    assert.equal(migrationHealth(node({isConnected:true,isDisabled:true})),'disabled')
    assert.equal(migrationHealth(node({isConnected:false})),'offline')
    assert.equal(migrationHealth(node({isConnected:true})),'online')
})

test('manual confirmation scope changes when any selected target or source pair changes', () => {
    const plan = rows => buildPanelIpMigrationPlan(oldIp,newIp,['registered-a'],rows)
    const base = migrationScope(plan([node()]))
    assert.equal(migrationScope(plan([node({isConnected:false})])),base)
    for (const changed of [{address:'another.example.test'},{port:443},{hasProxy:true},{isDisabled:true}]) {
        assert.notEqual(migrationScope(plan([node(changed)])),base)
    }
    assert.notEqual(migrationScope(buildPanelIpMigrationPlan(oldIp,'203.0.113.8',['registered-a'],[node()])),base)
    assert.equal(migrationScope(buildPanelIpMigrationPlan(oldIp,newIp,[],[node()])),'')
})

test('authenticated Advanced entry mounts the real wizard, existing authorized GET refetch only', () => {
    const page = readFileSync(new URL('../src/pages/dashboard/advanced/advanced.page.tsx',import.meta.url),'utf8')
    const entry = page.slice(page.indexOf('<Accordion.Item value="panel-ip-migration">'),page.indexOf('<Accordion.Item value="tunnels">'))
    assert.match(entry,/Смена IP панели/)
    assert.match(entry,/<PanelIpMigrationFeature/)
    assert.match(entry,/nodes\.data\?\.map/)
    assert.match(entry,/port: n\.port/)
    assert.match(entry,/hasProxy: Boolean\(n\.proxyUrl\)/)
    assert.match(entry,/void nodes\.refetch\(\)/)
    const feature = readFileSync(new URL('../src/pages/dashboard/advanced/panel-ip-migration.feature.tsx',import.meta.url),'utf8')
    assert.doesNotMatch(feature,/executeMaintenance|useMutation|\bfetch\(|\baxios\b|\blocalStorage\b|\bsessionStorage\b|\bproxyUrl\b|dangerouslySetInnerHTML/)
    assert.match(feature,/label=\{l\('Я проверил подключение этой ноды с нового сервера \(ручная отметка\)'/)
    assert.match(feature,/Он отражает её известное состояние|Он отражает ее известное состояние/)
})
