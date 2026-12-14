import { decodeURLSafe, encode as encodeBase64, encodeURLSafe } from '@stablelib/base64'
import { generateKeyPairFromSeed, scalarMultBase } from '@stablelib/x25519'

export interface IRealityKeyPair {
    /** X25519 private key, base64url without padding (as `xray x25519` prints it). */
    privateKey: string
    /** X25519 public key (Xray calls it "Password"), base64url without padding. */
    publicKey: string
}

const toBase64Url = (bytes: Uint8Array): string => encodeURLSafe(bytes).replace(/=+$/g, '')

/**
 * Same clamping as Xray (`xray x25519`): clear the low 3 bits, clear the high bit
 * and set the second-highest bit of the last byte.
 */
export const clampX25519PrivateKey = (bytes: Uint8Array): Uint8Array => {
    const key = new Uint8Array(bytes)
    key[0] &= 248
    key[31] &= 127
    key[31] |= 64
    return key
}

export const generateRandomBytes = (length: number): Uint8Array => {
    const bytes = new Uint8Array(length)
    crypto.getRandomValues(bytes)
    return bytes
}

/** Derives the Reality public key from a 32-byte private key (pure JS, no WASM). */
export const deriveRealityPublicKey = (privateKey: Uint8Array): Uint8Array => {
    if (privateKey.length !== 32) {
        throw new Error('X25519 private key must be 32 bytes')
    }
    return scalarMultBase(privateKey)
}

export const realityKeyPairFromSeed = (seed: Uint8Array): IRealityKeyPair => {
    const clamped = clampX25519PrivateKey(seed)
    const kp = generateKeyPairFromSeed(clamped)
    return {
        privateKey: toBase64Url(kp.secretKey),
        publicKey: toBase64Url(deriveRealityPublicKey(kp.secretKey))
    }
}

export const generateRealityKeyPair = (): IRealityKeyPair =>
    realityKeyPairFromSeed(generateRandomBytes(32))

const toHex = (bytes: Uint8Array): string =>
    Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')

/** Reality shortId: hex string of even length, up to 16 chars (8 bytes). */
export const generateShortId = (bytes = 8): string => {
    const size = Math.min(8, Math.max(1, Math.floor(bytes)))
    return toHex(generateRandomBytes(size))
}

export const generateUuid = (): string => crypto.randomUUID()

/** Shadowsocks 2022 key: base64 (standard alphabet, with padding) of `bytes` random bytes. */
export const generateSs2022Key = (bytes = 32): string => encodeBase64(generateRandomBytes(bytes))

const PASSWORD_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'

/** Random alphanumeric password (rejection sampling to avoid modulo bias). */
export const generatePassword = (length = 16): string => {
    const alphabetLength = PASSWORD_ALPHABET.length
    const limit = 256 - (256 % alphabetLength)
    let result = ''
    while (result.length < length) {
        for (const byte of generateRandomBytes(length * 2)) {
            if (byte >= limit) continue
            result += PASSWORD_ALPHABET[byte % alphabetLength]
            if (result.length === length) break
        }
    }
    return result
}

/** Derives the Reality public key (base64url, no padding) from a base64url/base64 private key. */
export const deriveRealityPublicKeyFromString = (privateKey: string): string => {
    const normalized = privateKey.trim().replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
    try {
        const bytes = decodeURLSafe(normalized)
        if (bytes.length !== 32) return ''
        return toBase64Url(deriveRealityPublicKey(bytes))
    } catch {
        return ''
    }
}
