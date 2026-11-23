export const DEMO_VAULT_PASSPHRASE = "MHO-BULACAN-2026";
export const PBKDF2_ITERATIONS = 100_000;

export interface EncryptedField {
  version: "enc_v1";
  iv: string;
  salt: string;
  ciphertext: string;
  maskedPreview: string;
}

export class DecryptionError extends Error {
  constructor(message = "Invalid MHO Vault passphrase or corrupted ciphertext.") {
    super(message);
    this.name = "DecryptionError";
  }
}

export function isWebCryptoAvailable(): boolean {
  return (
    typeof globalThis !== "undefined" &&
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.subtle !== "undefined"
  );
}

function assertWebCrypto(): SubtleCrypto {
  if (!isWebCryptoAvailable()) {
    throw new Error(
      "Web Crypto API (crypto.subtle) is unavailable in this environment."
    );
  }
  return globalThis.crypto.subtle;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(base64, "base64"));
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = "";
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, "0");
  }
  return hex;
}

export function makeCipherPreview(
  ciphertextBase64: string,
  offset = 0
): string {
  try {
    const raw = base64ToBytes(ciphertextBase64);
    const start = Math.min(offset, Math.max(0, raw.length - 6));
    const slice = raw.slice(start, start + 6);
    const hex = bytesToHex(slice);
    return `enc_v1:${hex}...`;
  } catch {
    return "enc_v1:000000000000...";
  }
}

export async function deriveAesGcmKey(
  passphrase: string,
  salt: Uint8Array
): Promise<CryptoKey> {
  const subtle = assertWebCrypto();
  const trimmed = passphrase.trim();
  if (!trimmed) {
    throw new DecryptionError("MHO passphrase cannot be empty.");
  }

  const encoder = new TextEncoder();
  const baseKey = await subtle.importKey(
    "raw",
    toArrayBuffer(encoder.encode(trimmed)),
    "PBKDF2",
    false,
    ["deriveKey"]
  );

  return subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: toArrayBuffer(salt),
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    baseKey,
    {
      name: "AES-GCM",
      length: 256,
    },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptString(
  plaintext: string,
  passphrase: string
): Promise<EncryptedField> {
  const subtle = assertWebCrypto();
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesGcmKey(passphrase, salt);
  const encoded = new TextEncoder().encode(plaintext);

  const encryptedBuffer = await subtle.encrypt(
    {
      name: "AES-GCM",
      iv: toArrayBuffer(iv),
    },
    key,
    toArrayBuffer(encoded)
  );

  const cipherBytes = new Uint8Array(encryptedBuffer);
  const ciphertext = bytesToBase64(cipherBytes);

  return {
    version: "enc_v1",
    iv: bytesToBase64(iv),
    salt: bytesToBase64(salt),
    ciphertext,
    maskedPreview: makeCipherPreview(ciphertext, 0),
  };
}

export async function decryptString(
  encrypted: EncryptedField,
  passphrase: string
): Promise<string> {
  const subtle = assertWebCrypto();
  try {
    const salt = base64ToBytes(encrypted.salt);
    const iv = base64ToBytes(encrypted.iv);
    const cipherBytes = base64ToBytes(encrypted.ciphertext);
    const key = await deriveAesGcmKey(passphrase, salt);

    const decryptedBuffer = await subtle.decrypt(
      {
        name: "AES-GCM",
        iv: toArrayBuffer(iv),
      },
      key,
      toArrayBuffer(cipherBytes)
    );

    return new TextDecoder().decode(decryptedBuffer);
  } catch (err: unknown) {
    if (err instanceof DecryptionError) {
      throw err;
    }
    throw new DecryptionError();
  }
}

export async function encryptJson<T>(
  data: T,
  passphrase: string
): Promise<EncryptedField> {
  return encryptString(JSON.stringify(data), passphrase);
}

export async function decryptJson<T>(
  encrypted: EncryptedField,
  passphrase: string
): Promise<T> {
  const raw = await decryptString(encrypted, passphrase);
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new DecryptionError("Decrypted payload is not valid JSON.");
  }
}

export async function sha256Hex(input: string): Promise<string> {
  const subtle = assertWebCrypto();
  const encoded = new TextEncoder().encode(input);
  const digest = await subtle.digest("SHA-256", toArrayBuffer(encoded));
  return bytesToHex(new Uint8Array(digest));
}
