import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { getLetsEncryptFilePair, getProfileTlsFilePairs } from './tls-path-suggestions.ts'

describe('TLS file suggestions', () => {
    it('reuses paired paths from this profile, with duplicates removed', () => {
        const pair = { certificateFile: '/dev/shm/fullchain.pem', keyFile: '/dev/shm/privkey.pem' }
        const inbound = {
            tag: 'HY2',
            streamSettings: { tlsSettings: { certificates: [pair], serverName: 'vpn.example.com' } }
        }
        assert.deepEqual(getProfileTlsFilePairs({ inbounds: [inbound, inbound] }), [
            { ...pair, label: 'HY2 · vpn.example.com · /dev/shm/fullchain.pem' }
        ])
    })

    it('ignores malformed entries, missing paths, and inline certificate material', () => {
        const config = {
            inbounds: [
                null,
                {
                    streamSettings: {
                        tlsSettings: {
                            certificates: [
                                { certificate: ['inline certificate'], key: ['inline secret'] },
                                { certificateFile: '/only/a/certificate.pem' },
                                { certificateFile: 'relative.pem', keyFile: '/absolute/key.pem' }
                            ]
                        }
                    }
                }
            ]
        }
        assert.deepEqual(getProfileTlsFilePairs(config), [])
        assert.deepEqual(getProfileTlsFilePairs({ inbounds: {} }), [])
    })

    it('uses a DNS name for editable examples and rejects path-like SNI input', () => {
        assert.deepEqual(getLetsEncryptFilePair(' VPN.Example.COM. '), {
            certificateFile: '/etc/letsencrypt/live/vpn.example.com/fullchain.pem',
            keyFile: '/etc/letsencrypt/live/vpn.example.com/privkey.pem'
        })
        for (const value of ['', '../private', '*.example.com', '192.0.2.1', 'x.com:443']) {
            assert.match(
                getLetsEncryptFilePair(value).certificateFile,
                /\/example\.com\/fullchain\.pem$/
            )
        }
    })
})
