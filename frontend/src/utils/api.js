const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export async function uploadEncryptedFile({
    ciphertext,
    iv,
    originalName,
    mimeType,
    expiresAt = "",
}) {
    const formData = new FormData();

    const encryptedBlob = new Blob([ciphertext], {
        type: "application/octet-stream",
    });

    formData.append("file", encryptedBlob, "encrypted-file.enc");
    formData.append("iv", iv);
    formData.append("originalName", originalName);
    formData.append(
        "mimeType",
        mimeType || "application/octet-stream"
    );

    if (expiresAt) {
        formData.append("expiresAt", expiresAt);
    }

    const response = await fetch(
        `${API_BASE_URL}/api/files/upload`,
        {
            method: "POST",
            body: formData,
        }
    );

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.message || "Upload failed");
    }

    return result;
}

export async function downloadEncryptedFile(fileId) {
  const response = await fetch(
    `${API_BASE_URL}/api/files/${fileId}`
  );

  if (!response.ok) {
    const result = await response.json();
    throw new Error(result.message || "Download failed");
  }

  const ciphertext = await response.arrayBuffer();

  const iv = response.headers.get("X-File-IV");
  const encodedName = response.headers.get("X-File-Name");
  const mimeType = response.headers.get("X-File-Mime");

  if (!iv || !encodedName) {
    throw new Error("File metadata is missing");
  }

  return {
    ciphertext,
    iv,
    originalName: decodeURIComponent(encodedName),
    mimeType: mimeType || "application/octet-stream",
  };
}