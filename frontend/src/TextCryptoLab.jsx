import { useState } from "react";
import {
  generateKey,
  encryptText,
  decryptText,
} from "./utils/cryptoUtils";

function TextCryptoLab() {
  const [text, setText] = useState("");
  const [key, setKey] = useState("");
  const [encrypted, setEncrypted] = useState(null);
  const [decrypted, setDecrypted] = useState("");
  const [status, setStatus] = useState("");

  const handleGenerateKey = () => {
    setKey(generateKey());
    setEncrypted(null);
    setDecrypted("");
    setStatus("Encryption key generated.");
  };

  const handleEncrypt = async () => {
    if (!text || !key) {
      setStatus("Enter text and generate a key first.");
      return;
    }

    try {
      const result = await encryptText(text, key);
      setEncrypted(result);
      setDecrypted("");
      setStatus("Text encrypted successfully!");
    } catch (error) {
      setStatus("Encryption failed.");
    }
  };

  const handleDecrypt = async () => {
    if (!encrypted || !key) return;

    try {
      const result = await decryptText(
        encrypted.ciphertext,
        encrypted.iv,
        key
      );

      setDecrypted(result);
      setStatus("Text decrypted successfully!");
    } catch (error) {
      setStatus("Decryption failed.");
    }
  };

  return (
    <div>
      <h1>Text Encryption Lab</h1>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Enter text to encrypt"
        rows="5"
      />

      <br /><br />

      <button onClick={handleGenerateKey}>
        Generate Key
      </button>

      {key && <p>Key: {key}</p>}

      <br />

      <button onClick={handleEncrypt}>
        Encrypt Text
      </button>

      {encrypted && (
        <>
          <h3>Encrypted Text</h3>
          <textarea
            value={encrypted.ciphertext}
            readOnly
            rows="4"
          />

          <p>IV: {encrypted.iv}</p>

          <button onClick={handleDecrypt}>
            Decrypt Text
          </button>
        </>
      )}

      {decrypted && (
        <>
          <h3>Decrypted Text</h3>
          <p>{decrypted}</p>
        </>
      )}

      <h3>{status}</h3>
    </div>
  );
}

export default TextCryptoLab;