require("dotenv").config();

const s3 = require("./s3");
const { PutObjectCommand, GetObjectCommand } =
  require("@aws-sdk/client-s3");

async function streamToBuffer(stream) {
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function testUpload() {
  try {
    const originalText = Buffer.from(
      "GuardianBox S3 Encryption Proof"
    );

    // Test ciphertext (encrypted-looking sample data)
    const encryptedData = Buffer.from(
      originalText.toString("base64")
    );

    const key = "guardianbox-test-proof.enc";

    await s3.send(
      new PutObjectCommand({
        Bucket: process.env.AWS_BUCKET_NAME,
        Key: key,
        Body: encryptedData,
        ContentType: "application/octet-stream",
      })
    );

    console.log("Test file uploaded to Tigris!");

    const result = await s3.send(
      new GetObjectCommand({
        Bucket: process.env.AWS_BUCKET_NAME,
        Key: key,
      })
    );

    const storedData = await streamToBuffer(result.Body);

    console.log("Stored object size:", storedData.length);
    console.log(
      "Stored data matches plaintext:",
      storedData.equals(originalText)
    );

    console.log("Tigris upload and download test complete.");
  } catch (error) {
    console.error("Tigris test failed:", error.message);
  }
}

testUpload();