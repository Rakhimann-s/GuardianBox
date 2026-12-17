import { useState } from "react";
import {
  uploadEncryptedFile,
  downloadEncryptedFile,
} from "./utils/api";
import {
  generateKey,
  encryptFile,
  decryptFile,
} from "./utils/cryptoUtils";

function CryptoLab() {
  const [file, setFile] = useState(null);
  const [key, setKey] = useState("");
  const [encryptedData, setEncryptedData] = useState(null);
  const [status, setStatus] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadedFileId, setUploadedFileId] = useState("");
  const [shareLink, setShareLink] = useState("");
  const [expiry, setExpiry] = useState("24");

  const handleGenerateKey = () => {
    try {
      const newKey = generateKey();
      setKey(newKey);
      setEncryptedData(null);
      setUploadedFileId("");
      setStatus("Encryption key generated successfully.");
    } catch (error) {
      setStatus("Key generation failed.");
    }
  };

  const handleEncrypt = async () => {
    if (!file || !key) {
      setStatus("Please select a file and generate a key.");
      return;
    }

    try {
      setStatus("Encrypting file...");
      setUploadedFileId("");

      const result = await encryptFile(file, key);

      setEncryptedData(result);
      setStatus("File encrypted successfully!");
    } catch (error) {
      setStatus("Encryption failed: " + error.message);
    }
  };

  const handleUpload = async () => {
    if (!encryptedData || !file) {
      setStatus("Please encrypt a file first.");
      return;
    }

    try {
      setUploading(true);
      setStatus("Uploading encrypted file...");

      const expiresAt = expiry
        ? new Date(
          Date.now() + Number(expiry) * 60 * 60 * 1000
        ).toISOString()
        : "";

      const result = await uploadEncryptedFile({
        ciphertext: encryptedData.ciphertext,
        iv: encryptedData.iv,
        originalName: file.name,
        mimeType: file.type,
        expiresAt: expiresAt,
      });

      setUploadedFileId(result.fileId);
      setStatus("Encrypted file uploaded successfully!");
    } catch (error) {
      setStatus("Upload failed: " + error.message);
    } finally {
      setUploading(false);
    }
  };
  
  const handleDownload = async () => {
    if (!uploadedFileId || !key) {
      setStatus("File ID or encryption key is missing.");
      return;
    }

    try {
      setStatus("Downloading encrypted file...");

      const downloaded = await downloadEncryptedFile(uploadedFileId);

      setStatus("Decrypting file...");

      const decryptedBlob = await decryptFile(
        downloaded.ciphertext,
        downloaded.iv,
        key,
        downloaded.mimeType
      );

      const url = URL.createObjectURL(decryptedBlob);
      const link = document.createElement("a");

      link.href = url;
      link.download = downloaded.originalName;

      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1000);

      setStatus("File decrypted and downloaded successfully!");
    } catch (error) {
      setStatus("Download/Decryption failed: " + error.message);
    }
  };

  const handleGenerateShareLink = async () => {
    if (!uploadedFileId || !key) {
      setStatus("Upload a file and generate an encryption key first.");
      return;
    }

    try {
      const link = `${window.location.origin}/share/${uploadedFileId}#${key}`;

      setShareLink(link);
      setStatus("Secure sharing link generated successfully.");
    } catch (error) {
      console.error("Share link error:", error);
      setStatus("Share link error:" + error.message);
    }
  };

  return (
    <div className="crypto-lab">
      <h1>GuardianBox Crypto Lab</h1>

      <p>Secure your files with AES-GCM encryption.</p>

      <input
        type="file"
        onChange={(e) => {
          setFile(e.target.files[0] || null);
          setEncryptedData(null);
          setUploadedFileId("");
          setStatus("");
        }}
      />

      <br /><br />

      <label>File Expiry: </label>

      <select
        value={expiry}
        onChange={(e) => setExpiry(e.target.value)}
      >
        <option value="1">1 Hour</option>
        <option value="6">6 Hours</option>
        <option value="24">24 Hours</option>
        <option value="72">3 Days</option>
        <option value="168">7 Days</option>
        <option value="">Never Expire</option>
      </select>

      <br /><br />

      <button onClick={handleGenerateKey}>
        Generate Encryption Key
      </button>

      <br /><br />

      {key && (
        <p>
          <strong>Encryption Key:</strong> {key}
        </p>
      )}

      <button onClick={handleEncrypt}>
        Encrypt File
      </button>

      {encryptedData && (
        <>
          <p>
            Encrypted file size:{" "}
            {encryptedData.ciphertext.byteLength} bytes
          </p>

          <button
            onClick={handleUpload}
            disabled={uploading}
          >
            {uploading ? "Uploading..." : "Upload Encrypted File"}
          </button>

          {uploadedFileId && (
            <>
              <br /><br />

              <button onClick={handleDownload}>
                Download & Decrypt File
              </button>

              <br /><br />

              <button onClick={handleGenerateShareLink}>
                Generate Secure Share Link
              </button>

              {shareLink && (
                <p>
                  <strong>Share Link:</strong>
                  <br />
                  <input
                    type="text"
                    value={shareLink}
                    readOnly
                  />
                  <button onClick={() => navigator.clipboard.writeText(shareLink)}>
                    Copy Link
                  </button>
                </p>
              )}
            </>
          )}

        </>
      )}

      <h3>{status}</h3>

      {uploadedFileId && (
        <p>
          **Uploaded File ID:** {uploadedFileId}
        </p>
      )}
    </div>
  );
}

export default CryptoLab;