import assert from 'node:assert/strict'
import test from 'node:test'
import { createBalancerTemplate, newTemplateName, newTemplateSchema } from '../src/widgets/dashboard/node-extensions/client-auto-balancer-template.model.ts'

const from = '10000000-0000-4000-8000-000000000001'
const to = '10000000-0000-4000-8000-000000000002'
const created = {uuid: to, name: 'AutoBalancer2', templateType: 'XRAY_JSON'}
const content = {routing: {rules:[]}, remnawave: {autoBalancer: true}}
const makeAPI = (calls) => ({
    read: async (id) => { calls.push(['read',id]); return content },
    create: async (name) => { calls.push(['create', name]); return created },
    copy: async (id, value) => { calls.push(['copy',id,value]) }
})

test('new template name matches backend and blocks reserved name', () => {
    assert.equal(newTemplateName.parse(' AutoBalancer2 '), 'AutoBalancer2')
    for (const name of ['', 'a', 'Default','Новый','test\nnewline', 'test!']) assert.equal(newTemplateName.safeParse(name).success,false)
    assert.equal(newTemplateSchema.safeParse({response:created}).success,true)
    assert.equal(newTemplateSchema.safeParse({response:{...created,templateType:'CLASH'}}).success,false)
})
test('standard template creates exactly one record, no copy or assignments', async () => {
    const calls = []
    assert.deepEqual(await createBalancerTemplate('AutoBalancer2',null,makeAPI(calls)),{template:created,copyFailed:false})
    assert.deepEqual(calls,[['create','AutoBalancer2']])
})
test('clone reads source first and modifies only new UUID', async () => {
    const calls = []
    assert.deepEqual(await createBalancerTemplate('AutoBalancer2',from,makeAPI(calls)),{template:created,copyFailed:false})
    assert.deepEqual(calls,[['read',from],['create','AutoBalancer2'],['copy',to,content]])
})
test('source read failure and bad name never create a template', async () => {
    const calls = []
    const api = makeAPI(calls)
    api.read = async () => { throw Error('unavailable') }
    await assert.rejects(createBalancerTemplate('AutoBalancer2',from,api),/unavailable/)
    await assert.rejects(createBalancerTemplate('Default',from,api))
    assert.deepEqual(calls,[])
})
test('copy failure leaves new record with warning, never retries or deletes', async () => {
    const calls = []
    const api = makeAPI(calls)
    api.copy = async (id) => { calls.push(['copy',id]); throw Error('unavailable') }
    assert.deepEqual(await createBalancerTemplate('AutoBalancer2',from,api),{template:created,copyFailed:true})
    assert.deepEqual(calls,[['read',from],['create','AutoBalancer2'],['copy',to]])
})
