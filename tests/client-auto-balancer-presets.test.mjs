import assert from 'node:assert/strict'
import test from 'node:test'
import { applyPreset, parseWhitelist, validatePresetInput } from '../src/widgets/dashboard/node-extensions/client-auto-balancer-presets.model.ts'
import { readBalancerSettings, isBalancerActive } from '../src/widgets/dashboard/node-extensions/client-auto-balancer.model.ts'
import { createBalancerTemplate } from '../src/widgets/dashboard/node-extensions/client-auto-balancer-template.model.ts'
const base = {dns:{servers:['1.1.1.1']},routing:{domainStrategy:'IPIfNonMatch',rules:[
    {type:'field',protocol:['bittorrent'],outboundTag:'direct'},
    {type:'field',domain:['domain:example.org'],outboundTag:'direct'},
    {type:'field',network:'tcp,udp',outboundTag:'proxy'}]},
    outbounds:[{tag:'direct',protocol:'freedom'},{tag:'block',protocol:'blackhole'}], inbounds:[]}
const input = (preset, options={})=>({preset, settings:{},whitelist:'',inheritDirect:false,dns:'',rules:'',...options})
const lastProxy = out=>assert.deepEqual(out.routing.rules.at(-1),{type:'field',network:'tcp,udp',outboundTag:'proxy'})
const id='10000000-0000-4000-8000-000000000001', createdId='10000000-0000-4000-8000-000000000002'
const copy = structuredClone(base)
test('all three strategy presets preserve base routing and DNS and activate auto',()=>{
    for (const [preset,strategy] of [['stable','leastLoad'],['ping','leastPing'],['roundRobin','roundRobin']]) {
        const out=applyPreset(base,input(preset))
        assert.equal(isBalancerActive(out),true); assert.equal(readBalancerSettings(out).strategy,strategy)
        assert.deepEqual(out.dns,base.dns);assert.deepEqual(out.routing,base.routing); lastProxy(out)
    }
    assert.deepEqual(base,copy)
})
test('full VPN discards inherited direct rules, allows local destinations and explicitly selected whitelist',()=>{
    const out=applyPreset(base,input('full',{whitelist:'full:example.net\n192.0.2.0/24'}))
    assert.equal(out.routing.rules.some(r=>r.protocol||r.domain?.includes('domain:example.org')),false)
    assert.ok(out.routing.rules.some(r=>r.domain?.includes('full:example.net')))
    assert.ok(out.routing.rules.some(r=>r.ip?.includes('192.0.2.0/24')))
    assert.ok(out.routing.rules.some(r=>r.ip?.includes('192.168.0.0/16')))
    assert.equal(out.routing.rules.some(r=>r.ip?.includes('geoip:ru')),false)
    assert.equal(out.routing.domainStrategy,'IPOnDemand')
    lastProxy(out)
})
test('Russia preset uses geosite/category and geoip, no implicit inherited direct unless requested',()=>{
    const out=applyPreset(base,input('ru'))
    assert.ok(out.routing.rules.some(r=>r.domain?.includes('geosite:category-ru')))
    assert.ok(out.routing.rules.some(r=>r.ip?.includes('geoip:ru')))
    assert.equal(out.routing.rules.some(r=>r.domain?.includes('domain:example.org')),false); lastProxy(out)
    const inherited=applyPreset(base,input('ru',{inheritDirect:true}))
    assert.equal(inherited.routing.rules.some(r=>r.protocol),false)
    assert.ok(inherited.routing.rules.some(r=>r.domain?.includes('domain:example.org'))); lastProxy(inherited)
})
test('whitelist validation handles domain masks, IPv4/IPv6/CIDR and blocks bad inputs',()=>{
    assert.deepEqual(parseWhitelist('example.org\nfull:example.net\n1.1.1.1\n2001:db8::/32\ngeoip:ru\nexample.org'),[
        {type:'field',domain:['domain:example.org','full:example.net'],outboundTag:'direct'},
        {type:'field',ip:['1.1.1.1','2001:db8::/32','geoip:ru'],outboundTag:'direct'}])
    for(const entry of ['https://example.org','1.2.3.999','10.0.0.0/99','regexp:[','*.example.org','1.2.3.4 malicious','geoip:','evil.com:80','0.0.0.0/0','::/0','regexp:.*','geoip:!ru']) assert.throws(()=>parseWhitelist(entry),/недопустимое/)
})
test('manual DNS/rules choice and selected hosts are applied; invalid config blocked',()=>{
    const out=applyPreset(base,input('manual',{settings:{strategy:'leastPing',includeHostUuids:[id,createdId]},dns:'{"servers":["1.1.1.1","https://dns.google/dns-query"]}',rules:'[{"type":"field","domain":["example.net"],"outboundTag":"direct"}]'}))
    assert.deepEqual(readBalancerSettings(out),{strategy:'leastPing',includeHostUuids:[id,createdId]})
    assert.deepEqual(out.dns,{servers:['1.1.1.1','https://dns.google/dns-query']})
    assert.deepEqual(out.routing.rules[0],{type:'field',domain:['domain:example.net'],outboundTag:'direct'});lastProxy(out)
    for (const rules of ['bad JSON','{"not":"array"}','[{"type":"field","outboundTag":"direct"}]','[{"type":"field","ip":["10.0.0.0/99"],"outboundTag":"direct"}]','[{"type":"field","domain":["example.org"],"outboundTag":"bogus"}]','[{"type":"field","network":"tcp,udp","outboundTag":"block"}]']) assert.throws(()=>validatePresetInput(input('manual',{rules})))
    for (const dns of ['{}','{"servers":[]}','{"servers":["ftp://example.org"]}','{"servers":["1.1.1.1"],"queryStrategy":"invalid"}']) assert.throws(()=>validatePresetInput(input('manual',{dns})))
})
test('incompatible advanced base rejected, never strips custom injectors, observatory or broad direct rules',()=>{
    for (const advanced of [{...base,remnawave:{injectHosts:[]}}, {...base,observatory:{}}, {...base,routing:{rules:[{type:'field',outboundTag:'direct'}]}}]) {
        assert.throws(()=>applyPreset(advanced,input('full')),/несовместима/)
    }
    assert.throws(()=>applyPreset({...base,outbounds:[{tag:'direct',protocol:'blackhole'}]},input('full')),/несовместимый/)
})
test('create from standard applies preset only to newly created UUID; bad clone base prevents creation',async()=>{
    let calls=[]
    const api={read:async(uuid)=>{calls.push(['read',uuid]);return base},create:async()=>{calls.push(['create']);return {uuid:createdId,name:'New',templateType:'XRAY_JSON'}},copy:async(uuid,json)=>{calls.push(['patch',uuid]);assert.equal(isBalancerActive(json),true);lastProxy(json)}}
    await createBalancerTemplate('New',null,api,json=>applyPreset(json,input('full')))
    assert.deepEqual(calls,[['create'],['read',createdId],['patch',createdId]])
    calls=[]; await assert.rejects(createBalancerTemplate('New',id,{...api,read:async(uuid)=>{calls.push(['read',uuid]);return {...base,observatory:{}}}},json=>applyPreset(json,input('full'))))
    assert.deepEqual(calls,[['read',id]])
})
