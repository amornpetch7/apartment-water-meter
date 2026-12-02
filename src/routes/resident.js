import { Router } from "express";
import fs from "node:fs";
import path from "node:path";
import pool from "../db.js";
import { requireRole } from "../middleware/auth.js";
import { meterPhoto, uploadDirectory } from "../middleware/upload.js";
import { bangkokDate } from "../time.js";

const router = Router();
router.use(requireRole("resident"));

const dateOnly = (value) => value instanceof Date
  ? `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, "0")}-${String(value.getUTCDate()).padStart(2, "0")}`
  : String(value).slice(0, 10);
const cleanupUpload = (filePath) => fs.unlink(filePath, (error) => {
  if (error && error.code !== "ENOENT") console.error("Unable to clean up uploaded file", error);
});

async function hasExpectedImageSignature(file) {
  const handle = await fs.promises.open(file.path, "r");
  try {
    const header = Buffer.alloc(12);
    const { bytesRead } = await handle.read(header, 0, header.length, 0);
    if (file.mimetype === "image/jpeg") return bytesRead >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
    if (file.mimetype === "image/png") return bytesRead >= 8 && header.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    return file.mimetype === "image/webp" && bytesRead >= 12 &&
      header.toString("ascii", 0, 4) === "RIFF" && header.toString("ascii", 8, 12) === "WEBP";
  } finally {
    await handle.close();
  }
}

async function getRoom(userId) {
  const [rooms] = await pool.execute(
    "SELECT id, room_number FROM rooms WHERE user_id = ? LIMIT 1",
    [userId],
  );
  return rooms[0];
}

router.get("/profile", async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `SELECT u.id, u.username, u.full_name AS name, u.phone, r.room_number AS roomNumber
       FROM users u JOIN rooms r ON r.user_id = u.id WHERE u.id = ?`,
      [req.session.user.id],
    );
    if (!rows[0]) return res.status(404).json({ message: "ไม่พบข้อมูลผู้พักอาศัย" });
    res.json(rows[0]);
  } catch (error) {
    next(error);
  }
});

router.get("/meter/current", async (req, res, next) => {
  try {
    const room = await getRoom(req.session.user.id);
    if (!room) return res.status(404).json({ message: "ยังไม่ได้กำหนดห้องพัก" });
    const [settings] = await pool.execute(
      `SELECT reading_month AS readingMonth, start_date AS startDate, deadline,
              is_open AS isOpen
       FROM meter_settings ORDER BY reading_month DESC LIMIT 1`,
    );
    const setting = settings[0];
    if (!setting) return res.status(404).json({ message: "ยังไม่มีรอบส่งเลขมิเตอร์" });

    const [previousRows] = await pool.execute(
      `SELECT current_value FROM meter_readings
       WHERE room_id = ? AND status = 'approved'
       ORDER BY reading_month DESC LIMIT 1`,
      [room.id],
    );
    const [currentRows] = await pool.execute(
      `SELECT id, status, current_value AS currentValue, rejection_reason AS rejectionReason
       FROM meter_readings WHERE room_id = ? AND reading_month = ? LIMIT 1`,
      [room.id, setting.readingMonth],
    );
    res.json({
      roomNumber: room.room_number,
      readingMonth: setting.readingMonth,
      previousValue: previousRows[0]?.current_value ?? 0,
      deadline: setting.deadline,
      isOpen: Boolean(setting.is_open),
      submission: currentRows[0] || null,
    });
  } catch (error) {
    next(error);
  }
});

router.post("/meter/submit", meterPhoto.single("photo"), async (req, res, next) => {
  let connection;
  try {
    const readingText = typeof req.body.currentValue === "string" ? req.body.currentValue.trim() : "";
    if (!/^\d{1,9}(\.\d{1,2})?$/.test(readingText)) {
      if (req.file) cleanupUpload(req.file.path);
      return res.status(400).json({ message: "กรุณากรอกเลขมิเตอร์ให้ถูกต้อง" });
    }
    const currentValue = Number(readingText);
    if (!req.file) return res.status(400).json({ message: "กรุณาแนบภาพมิเตอร์" });
    if (!(await hasExpectedImageSignature(req.file))) {
      cleanupUpload(req.file.path);
      return res.status(400).json({ message: "ไฟล์ภาพไม่ถูกต้อง กรุณาเลือกภาพ JPG, PNG หรือ WEBP" });
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [rooms] = await connection.execute(
      "SELECT id FROM rooms WHERE user_id = ? LIMIT 1 FOR UPDATE",
      [req.session.user.id],
    );
    if (!rooms[0]) {
      await connection.rollback();
      cleanupUpload(req.file.path);
      return res.status(404).json({ message: "ยังไม่ได้กำหนดห้องพัก" });
    }
    const [settings] = await connection.execute(
      `SELECT reading_month, start_date, deadline, is_open FROM meter_settings
       ORDER BY reading_month DESC LIMIT 1 FOR UPDATE`,
    );
    const setting = settings[0];
    const today = bangkokDate();
    if (!setting || !setting.is_open || today < dateOnly(setting.start_date) ||
        today > dateOnly(setting.deadline)) {
      await connection.rollback();
      cleanupUpload(req.file.path);
      return res.status(409).json({ message: "ขณะนี้ไม่อยู่ในช่วงเวลาส่งเลขมิเตอร์" });
    }
    const [existing] = await connection.execute(
      "SELECT id, status, image_path FROM meter_readings WHERE room_id = ? AND reading_month = ? FOR UPDATE",
      [rooms[0].id, setting.reading_month],
    );
    if (existing[0] && existing[0].status !== "rejected") {
      await connection.rollback();
      cleanupUpload(req.file.path);
      return res.status(409).json({ message: "ส่งเลขมิเตอร์ประจำเดือนนี้แล้ว" });
    }
    const [previousRows] = await connection.execute(
      `SELECT current_value FROM meter_readings
       WHERE room_id = ? AND status = 'approved'
       ORDER BY reading_month DESC LIMIT 1`,
      [rooms[0].id],
    );
    const previousValue = previousRows[0]?.current_value ?? 0;
    if (currentValue < previousValue) {
      await connection.rollback();
      cleanupUpload(req.file.path);
      return res.status(400).json({ message: "เลขมิเตอร์ต้องไม่น้อยกว่ารอบก่อน" });
    }
    const usage = Math.round((currentValue - previousValue) * 100) / 100;
    let readingId;
    if (existing[0]) {
      await connection.execute(
        `UPDATE meter_readings SET previous_value = ?, current_value = ?, \`usage\` = ?,
                image_path = ?, status = 'pending', submitted_at = NOW(),
                reviewed_at = NULL, reviewed_by = NULL, rejection_reason = NULL
         WHERE id = ? AND status = 'rejected'`,
        [previousValue, currentValue, usage, req.file.filename, existing[0].id],
      );
      readingId = existing[0].id;
    } else {
      const [result] = await connection.execute(
        `INSERT INTO meter_readings
         (room_id, reading_month, previous_value, current_value, \`usage\`, image_path, status, submitted_at)
         VALUES (?, ?, ?, ?, ?, ?, 'pending', NOW())`,
        [
          rooms[0].id,
          setting.reading_month,
          previousValue,
          currentValue,
          usage,
          req.file.filename,
        ],
      );
      readingId = result.insertId;
    }
    await connection.commit();
    if (existing[0]) cleanupUpload(path.join(uploadDirectory, path.basename(existing[0].image_path)));
    res.status(201).json({
      id: readingId,
      readingMonth: setting.reading_month,
      previousValue,
      currentValue,
      usage,
      status: "pending",
    });
  } catch (error) {
    if (connection) await connection.rollback();
    if (req.file) cleanupUpload(req.file.path);
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "ส่งเลขมิเตอร์ประจำเดือนนี้แล้ว" });
    }
    next(error);
  } finally {
    if (connection) connection.release();
  }
});

router.get("/meter/history", async (req, res, next) => {
  try {
    const room = await getRoom(req.session.user.id);
    if (!room) return res.status(404).json({ message: "ยังไม่ได้กำหนดห้องพัก" });
    const [rows] = await pool.execute(
      `SELECT id, reading_month AS readingMonth, previous_value AS previousValue,
              current_value AS currentValue, \`usage\` AS \`usage\`, status, submitted_at AS submittedAt,
              rejection_reason AS rejectionReason
       FROM meter_readings WHERE room_id = ? ORDER BY reading_month DESC LIMIT 36`,
      [room.id],
    );
    res.json(rows.map((row) => ({ ...row, photoUrl: `/api/resident/meter/${row.id}/photo` })));
  } catch (error) {
    next(error);
  }
});

router.get("/meter/:id/photo", async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `SELECT mr.image_path FROM meter_readings mr
       JOIN rooms r ON r.id = mr.room_id
       WHERE mr.id = ? AND r.user_id = ?`,
      [req.params.id, req.session.user.id],
    );
    if (!rows[0]) return res.status(404).json({ message: "ไม่พบภาพมิเตอร์" });
    res.sendFile(path.join(uploadDirectory, path.basename(rows[0].image_path)));
  } catch (error) {
    next(error);
  }
});

export default router;
