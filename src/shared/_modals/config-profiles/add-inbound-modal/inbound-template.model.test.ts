import assert from 'node:assert/strict'
import test from 'node:test'

import {
    buildInboundTemplatePlanPayload,
    CERT_REQUIRED_TEMPLATES,
    createDefaultFullCycleValues,
    FULL_CYCLE_TEMPLATES,
    parseInboundTemplateCatalog,
    parseInboundTemplateInspect,
    validateInboundTemplateForm
} from './inbound-template.model'

const PROFILE = '22222222-2222-4222-8222-222222222222'
const NODE = '11111111-1111-4111-8111-111111111111'
const SQUAD = '33333333-3333-4333-8333-333333333333'

test('all 13 Xray templates build valid plan payloads when required fields are supplied', () => {
    assert.equal(FULL_CYCLE_TEMPLATES.length, 13)
    for (const tpl of FULL_CYCLE_TEMPLATES) {
        const vals = createDefaultFullCycleValues(tpl.id, PROFILE)
        vals.nodeUuids = [NODE]
        vals.squadUuids = [SQUAD]
        if (CERT_REQUIRED_TEMPLATES.has(tpl.id)) {
            vals.domain = 'node.example.com'
            vals.certificateFile = '/etc/letsencrypt/live/node.example.com/fullchain.pem'
            vals.keyFile = '/etc/letsencrypt/live/node.example.com/privkey.pem'
        }
        const errors = validateInboundTemplateForm(vals)
        assert.deepEqual(errors, [], `Expected no errors for ${tpl.id}`)
        const payload = buildInboundTemplatePlanPayload(vals)
        assert.equal(payload.templateId, tpl.id)
        assert.equal(payload.profileUuid, PROFILE)
        assert.deepEqual(payload.nodeUuids, [NODE])
        assert.deepEqual(payload.squadUuids, [SQUAD])
    }
})

test('validateInboundTemplateForm catches missing nodes, squads, cert traversal and bad paths', () => {
    const tls = createDefaultFullCycleValues('vless-tcp-tls', PROFILE)
    const errs = validateInboundTemplateForm(tls)
    assert.ok(errs.length >= 4)

    tls.nodeUuids = [NODE]
    tls.squadUuids = [SQUAD]
    tls.domain = 'node.example.com'
    tls.certificateFile = '/etc/letsencrypt/../shadow'
    tls.keyFile = '/etc/letsencrypt/live/node.example.com/privkey.pem'
    assert.ok(validateInboundTemplateForm(tls).some((e) => e.includes('сертификат')))

    const ws = createDefaultFullCycleValues('vless-ws', PROFILE)
    ws.nodeUuids = [NODE]
    ws.squadUuids = [SQUAD]
    ws.path = '/bad//path'
    assert.ok(validateInboundTemplateForm(ws).some((e) => e.includes('путь')))
})

test('parseInboundTemplateCatalog and parseInboundTemplateInspect handle empty/partial data safely', () => {
    const emptyCat = parseInboundTemplateCatalog(null)
    assert.deepEqual(emptyCat.nodes, [])
    assert.deepEqual(emptyCat.managedOperations, [])

    const ins = parseInboundTemplateInspect({
        nodeUuid: NODE,
        nodeName: 'FI',
        nodeAddress: '1.2.3.4',
        nginxServerName: 'fi.example.com',
        nginxHttp2: true,
        certificates: [
            {
                certificateFile: '/etc/letsencrypt/live/fi.example.com/fullchain.pem',
                keyFile: '/etc/letsencrypt/live/fi.example.com/privkey.pem',
                domains: ['fi.example.com'],
                notAfter: 'Apr 1 2027',
                valid: true,
                source: 'letsencrypt'
            }
        ]
    })
    assert.equal(ins.nginxServerName, 'fi.example.com')
    assert.equal(ins.certificates.length, 1)
})
