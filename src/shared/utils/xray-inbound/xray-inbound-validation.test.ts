import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
    buildInboundFromTemplate,
    createDefaultFormValues,
    INBOUND_TEMPLATES
} from './xray-inbound-templates'
import {
    appendInboundToProfile,
    parsePortSpec,
    validateInbound,
    validateInboundAgainstProfile
} from './xray-inbound-validation'

const profile = {
    log: { loglevel: 'info' },
    inbounds: [
        {
            tag: 'VLESS-REALITY',
            listen: '0.0.0.0',
            port: 443,
            protocol: 'vless',
            settings: { clients: [], decryption: 'none' }
        },
        {
            tag: 'HY2',
            port: 8443,
            protocol: 'hysteria',
            streamSettings: { network: 'hysteria' }
        }
    ],
    outbounds: [{ protocol: 'freedom', tag: 'DIRECT' }]
}

const codes = (issues: { code: string }[]) => issues.map((i) => i.code)

describe('templates', () => {
    it('TLS templates require certificate and key paths', () => {
        for (const template of INBOUND_TEMPLATES.filter((item) => item.tls)) {
            const inbound = buildInboundFromTemplate(
                template,
                createDefaultFormValues(template, [])
            )
            assert.ok(
                codes(validateInbound(inbound)).includes('tls-certificates-missing'),
                template.id
            )
        }
    })

    it('every template builds an inbound that passes inbound validation', () => {
        for (const template of INBOUND_TEMPLATES) {
            const inbound = buildInboundFromTemplate(template, {
                ...createDefaultFormValues(template, []),
                certificateFile: '/etc/letsencrypt/live/example.com/fullchain.pem',
                keyFile: '/etc/letsencrypt/live/example.com/privkey.pem'
            })
            assert.deepEqual(codes(validateInbound(inbound)), [], template.id)
        }
    })

    it('append keeps existing inbounds and adds the new one at the end', () => {
        const template = INBOUND_TEMPLATES[0]
        const inbound = buildInboundFromTemplate(template, {
            ...createDefaultFormValues(template, ['VLESS-REALITY']),
            port: 4443
        })
        const next = appendInboundToProfile(profile, inbound)
        const inbounds = next.inbounds as { tag: string }[]
        assert.equal(inbounds.length, 3)
        assert.equal(inbounds[0].tag, 'VLESS-REALITY')
        assert.equal(inbounds[2].tag, 'VLESS-REALITY-2')
        assert.equal((profile.inbounds as unknown[]).length, 2)
    })
})

describe('profile-wide checks', () => {
    it('detects duplicate tag in profile and in other profiles', () => {
        const inbound = { tag: 'VLESS-REALITY', port: 5000, protocol: 'vless' }
        assert.ok(codes(validateInboundAgainstProfile(profile, inbound)).includes('tag-duplicate'))
        const other = validateInboundAgainstProfile(
            { inbounds: [] },
            { tag: 'OTHER', port: 5000, protocol: 'vless' },
            { otherProfileConfigs: [{ inbounds: [{ tag: 'OTHER' }] }] }
        )
        assert.ok(codes(other).includes('tag-used-in-other-profile'))
    })

    it('detects a port used by another inbound on the same transport', () => {
        const tcp = { tag: 'NEW', port: 443, protocol: 'vless' }
        assert.ok(codes(validateInboundAgainstProfile(profile, tcp)).includes('port-in-use'))

        const udp = {
            tag: 'NEW-HY2',
            port: 443,
            protocol: 'hysteria',
            streamSettings: { network: 'hysteria' }
        }
        assert.ok(!codes(validateInboundAgainstProfile(profile, udp)).includes('port-in-use'))
    })

    it('parses port ranges', () => {
        assert.deepEqual(parsePortSpec('1000-2000,3000'), [
            { from: 1000, to: 2000 },
            { from: 3000, to: 3000 }
        ])
        assert.equal(parsePortSpec('abc'), null)
        assert.equal(parsePortSpec(70000), null)
    })
})

describe('inbound schema checks', () => {
    it('requires Reality privateKey, shortIds, serverNames and target', () => {
        const inbound = {
            tag: 'R',
            port: 1,
            protocol: 'vless',
            settings: { decryption: 'none' },
            streamSettings: { network: 'tcp', security: 'reality', realitySettings: {} }
        }
        const result = codes(validateInbound(inbound))
        for (const code of [
            'reality-private-key-missing',
            'reality-short-ids-missing',
            'reality-server-names-missing',
            'reality-target-missing'
        ]) {
            assert.ok(result.includes(code), code)
        }
    })

    it('rejects odd-length or non-hex shortIds', () => {
        const inbound = {
            tag: 'R',
            port: 1,
            protocol: 'trojan',
            streamSettings: {
                security: 'reality',
                realitySettings: {
                    privateKey: 'a'.repeat(43),
                    shortIds: ['abc'],
                    serverNames: ['a.com'],
                    dest: 'a.com:443'
                }
            }
        }
        assert.ok(codes(validateInbound(inbound)).includes('reality-short-id-invalid'))
    })

    it('rejects vmess (not supported by backend-X)', () => {
        const inbound = { tag: 'VM', port: 1, protocol: 'vmess' }
        assert.ok(codes(validateInbound(inbound)).includes('protocol-unsupported'))
    })

    it('checks SS2022 key length', () => {
        const short = {
            tag: 'SS',
            port: 1,
            protocol: 'shadowsocks',
            settings: {
                method: '2022-blake3-aes-256-gcm',
                password: Buffer.alloc(16).toString('base64')
            }
        }
        assert.ok(codes(validateInbound(short)).includes('ss2022-key-length'))
    })
})
