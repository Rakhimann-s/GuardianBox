// Convert bytes into URL-safe Base64
function bytesToBase64Url(bytes) {
  let binary = "";

  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
}

// Convert URL-safe Base64 into bytes
function base64UrlToBytes(value) {
  const base64 = value
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const padded = base64.padEnd(
    Math.ceil(base64.length / 4) * 4,
    "="
  );

  const binary = atob(padded);

  return Uint8Array.from(
    binary,
    (char) => char.charCodeAt(0)
  );
}

// Generate a secure 256-bit AES key
export function generateKey() {
  const rawKey = crypto.getRandomValues(
    new Uint8Array(32)
  );

  return bytesToBase64Url(rawKey);
}

// Import the encryption key
async function importEncryptionKey(keyString) {
  const rawKey = base64UrlToBytes(keyString);

  if (rawKey.length !== 32) {
    throw new Error("Invalid encryption key.");
  }

  return crypto.subtle.importKey(
    "raw",
    rawKey,
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"]
  );
}

// Encrypt a file using AES-GCM
export async function encryptFile(file, keyString) {
  const key = await importEncryptionKey(keyString);

  const iv = crypto.getRandomValues(
    new Uint8Array(12)
  );

  const fileData = await file.arrayBuffer();

  const ciphertext = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv: iv
    },
    key,
    fileData
  );

  return {
    ciphertext: ciphertext,
    iv: bytesToBase64Url(iv)
  };
}

// Decrypt the encrypted file
export async function decryptFile(
  ciphertext,
  ivString,
  keyString,
  mimeType = "application/octet-stream"
) {
  const key = await importEncryptionKey(keyString);

  const iv = base64UrlToBytes(ivString);

  if (iv.length !== 12) {
    throw new Error("Invalid initialization vector.");
  }

  const decryptedData = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: iv
    },
    key,
    ciphertext
  );

  return new Blob([decryptedData], {
    type: mimeType
  });
}

export async function encryptText(text, keyString) {
  const key = await importEncryptionKey(keyString);

  const iv = crypto.getRandomValues(
    new Uint8Array(12)
  );

  const encodedText = new TextEncoder().encode(text);

  const ciphertext = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv: iv
    },
    key,
    encodedText
  );

  return {
    ciphertext: bytesToBase64Url(
      new Uint8Array(ciphertext)
    ),
    iv: bytesToBase64Url(iv)
  };
}

export async function decryptText(
  encryptedText,
  ivString,
  keyString
) {
  const key = await importEncryptionKey(keyString);

  const iv = base64UrlToBytes(ivString);
  const ciphertext = base64UrlToBytes(encryptedText);

  if (iv.length !== 12) {
    throw new Error("Invalid initialization vector.");
  }

  const decryptedData = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: iv
    },
    key,
    ciphertext
  );

  return new TextDecoder().decode(decryptedData);
}