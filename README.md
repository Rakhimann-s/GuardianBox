# GuardianBox - End-to-End Encrypted File Sharing

## 1. Project Overview

GuardianBox is a zero-knowledge file sharing application. It allows users to encrypt files in their browser before uploading them to the server.

The server stores encrypted data and file metadata but does not receive the decryption key.

## 2. Technologies Used

- Frontend: React.js
- Backend: Node.js and Express.js
- Database: PostgreSQL
- Object Storage: S3-compatible SeaweedFS
- Cryptography: Web Crypto API
- Encryption Algorithm: AES-256-GCM
- Testing: Vitest

## 3. Security Architecture

GuardianBox uses client-side encryption.

1. The user selects a file.
2. The browser generates a secure encryption key.
3. AES-256-GCM encrypts the file.
4. The encrypted file and IV are uploaded to the backend.
5. The backend stores the encrypted object and metadata.
6. The decryption key remains on the client side and is included in the sharing URL hash.

The backend does not intentionally receive or store the decryption key.

## 4. Zero-Knowledge Design

The server stores:
- Encrypted file data
- Original filename
- MIME type
- File size
- Initialization Vector (IV)
- Expiration time
- Download count

The server does not store the decryption key.

## 5. File Expiration

GuardianBox supports:

- Time-based file expiration.
- Download-based expiration.
- Automatic deletion of expired database records and storage objects.

## 6. Security Audit

### Lost Sharing Link

If a user loses the sharing link and has no backup of the decryption key, the original file cannot be recovered by the server.

### Wrong Encryption Key

AES-GCM authentication detects an incorrect key or modified ciphertext. Decryption fails instead of returning the original file.

### Database Exposure

An attacker accessing the database may obtain file metadata, but the database does not contain the client-side decryption key.

### Storage Exposure

Files stored in object storage are encrypted before upload. Access to the stored object alone should not reveal the original file.

### Key Exposure

Anyone who obtains the complete sharing link may be able to access the encrypted file and its decryption key. Users should share links securely and avoid posting them publicly.

### Data Availability

If a file expires or reaches its download limit, it is deleted. Users should keep a secure backup of important original files.

## 7. Unit Testing

Vitest is used to test the cryptographic functions.

Tests include:

- Secure key generation.
- Text encryption and decryption.
- File encryption and decryption.
- Rejection of an incorrect encryption key.

Run tests using:

```bash
npm test -- --run
```

## 8. Project Status

The core encryption, upload, storage, download, expiration, and download-limit features have been tested locally.

Deployment and final security verification are pending.

## S3 Encryption Verification

GuardianBox was tested with an encrypted text file stored in SeaweedFS (S3-compatible storage).

Verification results:

- S3 object successfully retrieved.
- Stored object size: 47 bytes.
- Stored object did not match the original plaintext.
- No readable original text was found in the stored object.

Result: The uploaded object was stored as encrypted data rather than the original plaintext.

Note: This test confirms that the stored object is not identical to the original plaintext. It does not independently prove the strength of the encryption.
# GuardianBox
Zero-Knowledge Encrypted File Sharing System

