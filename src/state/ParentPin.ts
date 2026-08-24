export interface PinCredentials {
  pinSalt: string
  pinHash: string
}

export function isValidPin(pin: string): boolean {
  return /^\d{4}$/.test(pin)
}

export async function createPinCredentials(pin: string): Promise<PinCredentials> {
  if (!isValidPin(pin)) throw new Error('PIN must contain exactly four digits')
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return {
    pinSalt: toHex(salt),
    pinHash: await hashPin(pin, salt),
  }
}

export async function verifyPin(pin: string, credentials: PinCredentials): Promise<boolean> {
  if (!isValidPin(pin) || !credentials.pinSalt || !credentials.pinHash) return false
  try {
    const actual = await hashPin(pin, fromHex(credentials.pinSalt))
    return constantTimeEqual(actual, credentials.pinHash)
  } catch {
    return false
  }
}

async function hashPin(pin: string, salt: Uint8Array): Promise<string> {
  const pinBytes = new TextEncoder().encode(pin)
  const input = new Uint8Array(salt.length + pinBytes.length)
  input.set(salt)
  input.set(pinBytes, salt.length)
  const digest = await crypto.subtle.digest('SHA-256', input)
  return toHex(new Uint8Array(digest))
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function fromHex(value: string): Uint8Array {
  if (!/^[\da-f]+$/i.test(value) || value.length % 2 !== 0) throw new Error('Invalid salt')
  return Uint8Array.from(value.match(/.{2}/g) ?? [], (part) => Number.parseInt(part, 16))
}

function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false
  let difference = 0
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index)
  }
  return difference === 0
}