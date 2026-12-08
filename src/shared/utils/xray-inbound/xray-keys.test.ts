import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
    clampX25519PrivateKey,
    generatePassword,
    generateRealityKeyPair,
    generateShortId,
    generateSs2022Key,
    generateUuid,
    realityKeyPairFromSeed
} from './xray-keys'

const hex = (value: string) => Buffer.from(value, 'hex')

describe('Reality X25519 keys', () => {
    it('matches RFC 7748 §6.1 Alice vector, base64url without padding', () => {
        const pair = realityKeyPairFromSeed(
            hex('77076d0a7318a57d3c16c17251b26645df4c2f87ebc0992ab177fba51db92c2a')
        )
        assert.equal(pair.privateKey, 'cAdtCnMYpX08FsFyUbJmRd9ML4frwJkqsXf7pR25LGo')
        assert.equal(pair.publicKey, 'hSDwCYkwp1R0i33ctD73Wg2_Og0mOBr066SpjqqbTmo')
        assert.equal(
            Buffer.from(pair.publicKey, 'base64url').toString('hex'),
            '8520f0098930a754748b7ddcb43ef75a0dbf3a0d26381af4eba4a98eaa9b4e6a'
        )
    })

    it('matches RFC 7748 §6.1 Bob vector', () => {
        const pair = realityKeyPairFromSeed(
            hex('5dab087e624a8a4b79e17f8b83800ee66f3bb1292618b6fd1c2f8b27ff88e0eb')
        )
        assert.equal(
            Buffer.from(pair.publicKey, 'base64url').toString('hex'),
            'de9edb7d7b7dc1b4d35b61c2ece435373f8343c85b78674dadfc7e146f882b4f'
        )
    })

    it('clamps the private key like `xray x25519`', () => {
        const clamped = clampX25519PrivateKey(new Uint8Array(32).fill(0xff))
        assert.equal(clamped[0], 0xf8)
        assert.equal(clamped[31], 0x7f)
    })

    it('generated keys are 43-char base64url without padding and consistent', () => {
        const pair = generateRealityKeyPair()
        assert.match(pair.privateKey, /^[A-Za-z0-9_-]{43}$/)
        assert.match(pair.publicKey, /^[A-Za-z0-9_-]{43}$/)
        const again = realityKeyPairFromSeed(Buffer.from(pair.privateKey, 'base64url'))
        assert.equal(again.publicKey, pair.publicKey)
        assert.equal(again.privateKey, pair.privateKey)
    })
})

describe('other secrets', () => {
    it('shortId is 16 hex chars', () => {
        assert.match(generateShortId(), /^[0-9a-f]{16}$/)
        assert.match(generateShortId(4), /^[0-9a-f]{8}$/)
    })

    it('uuid is v4', () => {
        assert.match(
            generateUuid(),
            /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
        )
    })

    it('SS2022 key decodes to 32 bytes', () => {
        const key = generateSs2022Key(32)
        assert.equal(Buffer.from(key, 'base64').length, 32)
        assert.match(key, /^[A-Za-z0-9+/]{43}=$/)
    })

    it('password is alphanumeric of requested length', () => {
        assert.match(generatePassword(16), /^[A-Za-z0-9]{16}$/)
    })
})
