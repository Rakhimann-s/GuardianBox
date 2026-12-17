import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { downloadEncryptedFile } from "./utils/api";
import { decryptFile } from "./utils/cryptoUtils";

function SharePage() {
  const { id } = useParams();

  const [fileData, setFileData] = useState(null);
  const [status, setStatus] = useState("Loading shared file...");

  useEffect(() => {
    const loadFile = async () => {
      try {
        const key = window.location.hash.slice(1);

        if (!key) {
          throw new Error("Encryption key is missing.");
        }

        const data = await downloadEncryptedFile(id);

        setFileData({
          ...data,
          key,
        });

        setStatus("Encrypted file is ready to decrypt.");
      } catch (error) {
        setStatus(error.message);
      }
    };

    loadFile();
  }, [id]);

  const handleDecrypt = async () => {
    try {
      setStatus("Decrypting file...");

      const blob = await decryptFile(
        fileData.ciphertext,
        fileData.iv,
        fileData.key,
        fileData.mimeType
      );

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = fileData.originalName;

      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1000);

      setStatus("File decrypted and downloaded successfully!");
    } catch (error) {
      setStatus("Decryption failed. Check the sharing link.");
    }
  };

  return (
    <div>
      <h1>GuardianBox Secure Share</h1>

      <p>{status}</p>

      {fileData && (
        <button onClick={handleDecrypt}>
          Decrypt & Download File
        </button>
      )}
    </div>
  );
}

export default SharePage;