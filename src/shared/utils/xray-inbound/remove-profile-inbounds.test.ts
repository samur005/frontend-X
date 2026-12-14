import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { prepareInboundRemoval } from './remove-profile-inbounds.ts'

describe('bulk inbound removal', () => {
    const direct = { tag: 'DIRECT', protocol: 'freedom' }
    const api = { tag: 'API', protocol: 'dokodemo-door' }
    const standard = { tag: 'A', protocol: 'vless', port: 443 }
    const second = { tag: 'B', protocol: 'hysteria', port: 4443 }

    it('removes only checked tags and preserves other config sections', () => {
        const profile = { inbounds: [api, standard, second], outbounds: [direct] }
        assert.deepEqual(prepareInboundRemoval(profile, ['A', 'B']), {
            config: { inbounds: [api], outbounds: [direct] }
        })
        assert.equal(profile.inbounds.length, 3)
    })

    it('rejects empty or stale selections and duplicate tags', () => {
        const profile = { inbounds: [api, standard] }
        assert.deepEqual(prepareInboundRemoval(profile, []), { error: 'stale-selection' })
        assert.deepEqual(prepareInboundRemoval(profile, ['A', 'absent']), {
            error: 'stale-selection'
        })
        assert.deepEqual(prepareInboundRemoval({ inbounds: [api, standard, standard] }, ['A']), {
            error: 'stale-selection'
        })
    })

    it('rejects removing the last inbound or an unreadable profile', () => {
        assert.deepEqual(prepareInboundRemoval({ inbounds: [api] }, ['API']), {
            error: 'last-inbound'
        })
        assert.deepEqual(prepareInboundRemoval({}, ['A']), { error: 'invalid-config' })
    })

    it('blocks deletion when routing still names a selected tag', () => {
        const profile = {
            inbounds: [api, standard],
            routing: { rules: [{ inboundTag: ['API', 'A'] }] }
        }
        assert.deepEqual(prepareInboundRemoval(profile, ['A']), {
            error: 'routing-references',
            tags: ['A']
        })
    })
})
