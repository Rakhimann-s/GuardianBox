require("dotenv").config();

const s3 = require("./s3");
const { GetObjectCommand } = require("@aws-sdk/client-s3");

async function streamToBuffer(stream) {
  const chunks = [];

  for await (const chunk of stream) {
    chunks.push(chunk);
  }

  return Buffer.concat(chunks);
}

async function verifyEncryption() {
  try {
    const result = await s3.send(
      new GetObjectCommand({
        Bucket: process.env.AWS_BUCKET_NAME,
        Key: "9476d95a-07e3-4524-94e4-60ce059bc9a4.enc",
      })
    );

    const storedData = await streamToBuffer(result.Body);

    const originalText = Buffer.from(
      "GuardianBox S3 Encryption Proof"
    );

    console.log("S3 object found!");
    console.log("Stored object size:", storedData.length, "bytes");
    console.log(
      "Stored object matches original plaintext:",
      storedData.equals(originalText)
    );

    if (!storedData.equals(originalText)) {
      console.log("SUCCESS: S3 object is not stored as plain text.");
    } else {
      console.log("WARNING: Plain text detected!");
    }
  } catch (error) {
    console.error("Verification failed:", error.message);
  }
}

verifyEncryption();