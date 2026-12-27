import test from 'node:test'
import assert from 'node:assert/strict'
import { applyBalancerSettings, BALANCER_SETTINGS, DEFAULT_BALANCER_NAME, incompatibleReason,
    isBalancerActive, previewBalancerHosts, readBalancerSettings, settingsFingerprint } from '../src/widgets/dashboard/node-extensions/client-auto-balancer.model.ts'

const a='10000000-0000-4000-8000-000000000001', b='10000000-0000-4000-8000-000000000002', c='10000000-0000-4000-8000-000000000003'
function host(uuid, remark=uuid, options={}) { return { uuid, remark, inbound:{configProfileInboundUuid:'inbound'}, isDisabled:false,isHidden:false,tags:[],excludeFromSubscriptionTypes:[],...options } }

test('save settings with flag keeps unrelated template settings and disabling preserves preferences', () => {
    const input={routing:{rules:[]},remnawave:{futureSetting:'preserve'}}
    const settings={name:'Мой выбор',strategy:'leastPing',includeHostUuids:[a,b],excludeHostUuids:[c]}
    const enabled=applyBalancerSettings(input,true,settings)
    assert.equal(isBalancerActive(enabled),true)
    assert.deepEqual(readBalancerSettings(enabled),settings)
    assert.equal(enabled.remnawave.futureSetting,'preserve')
    const disabled=applyBalancerSettings(enabled,false)
    assert.equal(isBalancerActive(disabled),false)
    assert.deepEqual(readBalancerSettings(disabled),settings)
    assert.deepEqual(input,{routing:{rules:[]},remnawave:{futureSetting:'preserve'}})
    assert.notEqual(settingsFingerprint(enabled),settingsFingerprint(disabled))
})
test('preview respects explicit membership, exclusions, hidden/disabled/4G exclusions and conflicts', () => {
    const hosts=[host(a),host(b),host(c),host('hidden','h',{isHidden:true}),host('disabled','d',{isDisabled:true}),
        host('mobile','m',{tags:['MTS_4G']}),host('mobile-inbound','m',{inbound:{configProfileInboundUuid:'mobile'}}),
        host('format','f',{excludeFromSubscriptionTypes:['XRAY_JSON']}),host('clone','c',{tags:['CB:CLONE']}),
        host('non-xray','q',{inbound:{configProfileInboundUuid:null}}),host('advanced','a',{xrayJsonTemplateUuid:'advanced'}),
        host('collision',DEFAULT_BALANCER_NAME)]
    const preview=previewBalancerHosts(hosts,new Map([['mobile','4G-Megafon']]),new Set(['advanced']),
        {includeHostUuids:[a,b],excludeHostUuids:[b]})
    assert.deepEqual(preview.map(x=>x.status),['eligible','excluded','selected-out','hidden','disabled','4g','4g','excluded-format','clone','no-inbound','advanced-template','name-conflict'])
    assert.equal(previewBalancerHosts([host(a),host(b)],new Map(),new Set(),{}).filter(x=>x.status==='eligible').length,2)
})
test('invalid inputs and conflicting templates rejected', () => {
    assert.equal(BALANCER_SETTINGS.safeParse({name:'  '}).success,false)
    assert.equal(BALANCER_SETTINGS.safeParse({name:'x\n'}).success,true) // trimmed newline
    assert.equal(BALANCER_SETTINGS.safeParse({name:'x\ny'}).success,false)
    assert.equal(BALANCER_SETTINGS.safeParse({strategy:'unsupported'}).success,false)
    assert.equal(BALANCER_SETTINGS.safeParse({includeHostUuids:['bogus']}).success,false)
    assert.equal(BALANCER_SETTINGS.safeParse({includeHostUuids:[]}).success,false)
    assert.equal(incompatibleReason({remnawave:{injectHosts:[]}}),'injector')
    assert.equal(incompatibleReason({routing:{rules:[{type:'field',network:'tcp,udp',outboundTag:'direct'}]}}),'routing')
    assert.throws(()=>applyBalancerSettings({observatory:{}},true),/incompatible/)
    assert.equal(incompatibleReason({routing:{rules:[{type:'field',network:'udp',outboundTag:'block'}]}}),null)
})

test('unknown host override is not presented as an eligible candidate', () => {
    const preview=previewBalancerHosts([host(a),host(b,'nonchecked',{xrayJsonTemplateUuid:'unknown'})],
        new Map(),new Set(),{},new Set(['unknown']))
    assert.deepEqual(preview.map(x=>x.status),['eligible','unknown-template'])
})

test('custom routing script cannot be mixed with generated balancing rules', () => {
    assert.equal(incompatibleReason({routing:{script:'return true'}}),'routing-script')
    assert.throws(()=>applyBalancerSettings({routing:{script:'return true'}},true),/incompatible/)
})
