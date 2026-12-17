const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Pool } = require("pg");
const multer = require("multer");
const {
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} = require("@aws-sdk/client-s3");
require("dotenv").config();
const s3 = require("./s3");
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const STORAGE_DIR = path.join(__dirname, "storage");
if (!fs.existsSync(STORAGE_DIR)) {
  fs.mkdirSync(STORAGE_DIR, {
    recursive: true,
  });
}

async function cleanupExpiredFiles() {
  try {
    const result = await pool.query(
      `SELECT id, storage_key
       FROM files
       WHERE expires_at IS NOT NULL
       AND expires_at <= NOW()`
    );

    for (const file of result.rows) {
      if (path.basename(file.storage_key) !== file.storage_key) {
        continue;
      }

      await s3.send(
        new DeleteObjectCommand({
          Bucket: process.env.AWS_BUCKET_NAME,
          Key: file.storage_key,
        })
      );

      await pool.query(
        "DELETE FROM files WHERE id = $1",
        [file.id]
      );
    }

    console.log("Expired file cleanup completed.");
  } catch (error) {
    console.error("Cleanup error:", error.message);
  }
}

const app = express();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50 MB
  },
});

const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
  origin: [
    "http://localhost:5173",
    "https://guardianbox.pages.dev",
    "https://a6e9400d.guardianbox.pages.dev",
  ],
  methods: ["GET", "POST"],
  exposedHeaders: [
    "X-File-IV",
    "X-File-Name",
    "X-File-Mime",
  ],
}));

app.use(express.json());

// Home route
app.get("/", (req, res) => {
  res.send("GuardianBox Backend is running!");
});

// Health check route
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "GuardianBox Backend is healthy!",
  });
});

app.get("/api/db-check", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT current_database() AS database"
    );

    res.json({
      success: true,
      message: "PostgreSQL connected successfully!",
      database: result.rows[0].database,
    });
  } catch (error) {
    console.error("Database connection error:", error.message);

    res.status(500).json({
      success: false,
      message: "Database connection failed",
    });
  }
});

app.post("/api/files/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Encrypted file is required",
      });
    }

    const { iv, originalName, mimeType, expiresAt } = req.body;
    console.log("UPLOAD DEBUG:", {
      fileSize: req.file?.size,
      originalName,
      mimeType,
    });
    if (
      req.file.size === 0 ||
      typeof originalName !== "string" ||
      !originalName.trim() ||
      originalName.length > 255 ||
      (mimeType !== undefined &&
        (typeof mimeType !== "string" || mimeType.length > 150))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid file size or metadata",
      });
    }

    if (
      !iv ||
      !originalName.trim() ||
      !/^[A-Za-z0-9_-]+$/.test(iv)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid file metadata or IV",
      });
    }

    try {
      const decodedIV = Buffer.from(
        iv.replace(/-/g, "+").replace(/_/g, "/"),
        "base64"
      );

      if (decodedIV.length !== 12) {
        throw new Error("Invalid IV length");
      }
    } catch {
      return res.status(400).json({
        success: false,
        message: "IV must be a valid 12-byte value",
      });
    }

    if (expiresAt) {
      const expirationDate = new Date(expiresAt);

      if (
        Number.isNaN(expirationDate.getTime()) ||
        expirationDate.getTime() <= Date.now()
      ) {
        return res.status(400).json({
          success: false,
          message: "Expiration date must be in the future",
        });
      }
    }

    const storageKey = `${crypto.randomUUID()}.enc`;

    await s3.send(
      new PutObjectCommand({
        Bucket: process.env.AWS_BUCKET_NAME,
        Key: storageKey,
        Body: req.file.buffer,
        ContentType: "application/octet-stream",
        ServerSideEncryption: "AES256",
      })
    );

    const result = await pool.query(
      `INSERT INTO files
       (storage_key, original_name, mime_type, file_size, iv, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [
        storageKey,
        originalName,
        mimeType || "application/octet-stream",
        req.file.size,
        iv,
        expiresAt || null,
      ]
    );

    res.status(201).json({
      success: true,
      message: "Encrypted file received",
      fileId: result.rows[0].id,
    });
  } catch (error) {
    console.error("Upload error:", error.message);

    res.status(500).json({
      success: false,
      message: "File upload failed",
    });
  }
});

app.get("/api/files/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!/^\d+$/.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid file ID",
      });
    }

    const result = await pool.query(
      "SELECT storage_key, original_name, mime_type, iv, expires_at, max_downloads, download_count FROM files WHERE id = $1",
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "File not found",
      });
    }

    const file = result.rows[0];

    if (
      file.expires_at &&
      new Date(file.expires_at).getTime() <= Date.now()
    ) {
      await s3.send(
        new DeleteObjectCommand({
          Bucket: process.env.AWS_BUCKET_NAME,
          Key: file.storage_key,
        })
      );

      await pool.query(
        "DELETE FROM files WHERE id = $1",
        [id]
      );

      return res.status(410).json({
        success: false,
        message: "This file has expired",
      });
    }

    if (path.basename(file.storage_key) !== file.storage_key) {
      return res.status(400).json({
        success: false,
        message: "Invalid storage key",
      });
    }

    if (
      file.max_downloads !== null &&
      file.download_count >= file.max_downloads
    ) {
      return res.status(410).json({
        success: false,
        message: "Download limit reached",
      });
    }

    let s3File;

    try {
      s3File = await s3.send(
        new GetObjectCommand({
          Bucket: process.env.AWS_BUCKET_NAME,
          Key: file.storage_key,
        })
      );
    } catch (error) {
      if (
        error.name === "NoSuchKey" ||
        error.name === "NotFound"
      ) {
        return res.status(404).json({
          success: false,
          message: "Stored file not found",
        });
      }

      throw error;
    }

    const downloadResult = await pool.query(
      `UPDATE files
   SET download_count = download_count + 1
   WHERE id = $1
   AND (max_downloads IS NULL OR download_count < max_downloads)
   RETURNING id, max_downloads, download_count`,
      [id]
    );

    if (downloadResult.rows.length === 0) {
      return res.status(410).json({
        success: false,
        message: "Download limit reached",
      });
    }

    const updatedFile = downloadResult.rows[0];

    const shouldDelete =
      updatedFile.max_downloads !== null &&
      updatedFile.download_count >= updatedFile.max_downloads;

    s3File.Body.on("error", (streamError) => {
      console.error("S3 download stream error:", streamError.message);

      if (!res.headersSent) {
        res.status(500).json({
          success: false,
          message: "File download failed",
        });
      } else {
        res.destroy(streamError);
      }
    });

    res.on("finish", async () => {
      if (shouldDelete) {
        try {
          await s3.send(
            new DeleteObjectCommand({
              Bucket: process.env.AWS_BUCKET_NAME,
              Key: file.storage_key,
            })
          );

          await pool.query(
            "DELETE FROM files WHERE id = $1",
            [id]
          );

          console.log("Download limit reached; file deleted.");
        } catch (error) {
          console.error("Download-limit cleanup error:", error.message);
        }
      }
    });

    res.setHeader("Content-Type", "application/octet-stream");
    res.setHeader("X-File-IV", file.iv);
    res.setHeader("X-File-Name", encodeURIComponent(file.original_name));
    res.setHeader("X-File-Mime", file.mime_type || "application/octet-stream");

    s3File.Body.pipe(res);

  } catch (error) {
    console.error("File retrieval error:", error.message);

    res.status(500).json({
      success: false,
      message: "Unable to retrieve file",
    });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(
    `GuardianBox Backend running on port ${PORT}`
  );
});

cleanupExpiredFiles();

setInterval(() => {
  cleanupExpiredFiles();
}, 60 * 1000);