import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express from "express";
import session from "express-session";
import pool from "./src/db.js";
import authRoutes from "./src/routes/auth.js";
import residentRoutes from "./src/routes/resident.js";
import adminRoutes from "./src/routes/admin.js";

const app = express();
const port = Number(process.env.PORT || 5000);
const allowedOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";
if (process.env.NODE_ENV === "production" && !process.env.CLIENT_ORIGIN) {
  throw new Error("CLIENT_ORIGIN must be configured in production");
}
if (process.env.NODE_ENV === "production" && (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32)) {
  throw new Error("SESSION_SECRET must contain at least 32 characters in production");
}
class MySQLSessionStore extends session.Store {
  get(sessionId, callback) {
    pool.execute("SELECT data, expires FROM sessions WHERE session_id = ?", [sessionId])
      .then(([rows]) => {
        const row = rows[0];
        if (!row) return callback(null, null);
        if (Number(row.expires) <= Math.floor(Date.now() / 1000)) {
          return this.destroy(sessionId, (error) => callback(error, null));
        }
        callback(null, JSON.parse(row.data));
      })
      .catch(callback);
  }

  set(sessionId, sessionData, callback) {
    const expiresAt = sessionData.cookie?.expires
      ? new Date(sessionData.cookie.expires).getTime()
      : Date.now() + 8 * 60 * 60 * 1000;
    pool.execute(
      `INSERT INTO sessions (session_id, expires, data) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE expires = VALUES(expires), data = VALUES(data)`,
      [sessionId, Math.floor(expiresAt / 1000), JSON.stringify(sessionData)],
    ).then(() => callback?.()).catch((error) => callback?.(error));
  }

  touch(sessionId, sessionData, callback) {
    const expiresAt = sessionData.cookie?.expires
      ? new Date(sessionData.cookie.expires).getTime()
      : Date.now() + 8 * 60 * 60 * 1000;
    pool.execute(
      "UPDATE sessions SET expires = ? WHERE session_id = ?",
      [Math.floor(expiresAt / 1000), sessionId],
    ).then(() => callback?.()).catch((error) => callback?.(error));
  }

  destroy(sessionId, callback) {
    pool.execute("DELETE FROM sessions WHERE session_id = ?", [sessionId])
      .then(() => callback?.()).catch((error) => callback?.(error));
  }
}
const sessionStore = new MySQLSessionStore();

app.disable("x-powered-by");
if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);
app.use(cors({
  origin: allowedOrigin,
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "OPTIONS"],
}));
app.use((req, res, next) => {
  const origin = req.get("origin");
  if (origin && ["POST", "PUT", "PATCH", "DELETE"].includes(req.method) && origin !== allowedOrigin) {
    return res.status(403).json({ message: "คำขอจากแหล่งที่มานี้ไม่ได้รับอนุญาต" });
  }
  next();
});
app.use(express.json({ limit: "100kb" }));
app.get("/api/health", (_req, res) => {
  res.json({ success: true, message: "ระบบ API พร้อมให้บริการ" });
});
app.use(session({
  name: "water.sid",
  secret: process.env.SESSION_SECRET || "development-only-change-this-secret",
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 1000 * 60 * 60 * 8,
  },
}));
app.use("/api/auth", authRoutes);
app.use("/api/resident", residentRoutes);
app.use("/api/admin", adminRoutes);

const currentFile = fileURLToPath(import.meta.url);
const currentDirectory = path.dirname(currentFile);
if (process.env.NODE_ENV === "production") {
  app.use(express.static(path.resolve(currentDirectory, "frontend", "dist")));
  app.get("/{*path}", (_req, res) => res.sendFile(path.resolve(currentDirectory, "frontend", "dist", "index.html")));
}
app.use((req, res) => res.status(404).json({ message: "ไม่พบเส้นทางที่ร้องขอ" }));
app.use((error, _req, res, _next) => {
  console.error(error);
  if (error.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({ message: "ไฟล์ภาพต้องมีขนาดไม่เกิน 5 MB" });
  }
  if (error.code && error.code.startsWith("LIMIT_")) {
    return res.status(400).json({ message: "ไฟล์ภาพไม่ถูกต้องหรือมีขนาดเกินกำหนด" });
  }
  if (error.message === "รองรับเฉพาะไฟล์ JPG, PNG หรือ WEBP") {
    return res.status(400).json({ message: error.message });
  }
  if (error.message === "ไฟล์ภาพไม่ถูกต้อง กรุณาเลือกภาพ JPG, PNG หรือ WEBP") {
    return res.status(400).json({ message: error.message });
  }
  res.status(500).json({ message: "เกิดข้อผิดพลาดในระบบ กรุณาลองอีกครั้ง" });
});

app.listen(port, () => {
  console.log(`Apartment water meter API running on port ${port}`);
});
