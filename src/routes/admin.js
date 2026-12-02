import { Router } from "express";
import path from "node:path";
import bcrypt from "bcryptjs";
import ExcelJS from "exceljs";
import pool from "../db.js";
import { requireRole } from "../middleware/auth.js";
import { uploadDirectory } from "../middleware/upload.js";
import { bangkokMonth } from "../time.js";

const router = Router();
router.use(requireRole("admin"));

function monthFilter(value) {
  return typeof value === "string" && /^\d{4}-\d{2}$/.test(value) ? value : null;
}

function pagination(query) {
  const parse = (value, fallback, maximum) => {
    if (value === undefined) return fallback;
    if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) return null;
    const number = Number(value);
    return number <= maximum ? number : null;
  };
  const page = parse(query.page, 1, Number.MAX_SAFE_INTEGER);
  const pageSize = parse(query.pageSize, 50, 100);
  const offset = page && pageSize ? (page - 1) * pageSize : NaN;
  return page && pageSize && Number.isSafeInteger(offset) ? { page, pageSize, offset } : null;
}

function readingFilters(query) {
  const clauses = [];
  const values = [];
  const month = monthFilter(query.month);
  if (query.month !== undefined && !month) {
    return { error: "กรุณาระบุเดือนในรูปแบบ YYYY-MM" };
  }
  if (query.status !== undefined && !["pending", "approved", "rejected"].includes(query.status)) {
    return { error: "สถานะรายการไม่ถูกต้อง" };
  }
  if (month) {
    clauses.push("mr.reading_month = ?");
    values.push(month);
  }
  if (typeof query.room === "string" && query.room.trim()) {
    clauses.push("r.room_number LIKE ?");
    values.push(`%${query.room.trim().slice(0, 50)}%`);
  }
  if (query.status) {
    clauses.push("mr.status = ?");
    values.push(query.status);
  }
  if (typeof query.search === "string" && query.search.trim()) {
    clauses.push("(r.room_number LIKE ? OR u.full_name LIKE ? OR u.username LIKE ?)");
    const term = `%${query.search.trim().slice(0, 100)}%`;
    values.push(term, term, term);
  }
  return { where: clauses.length ? `WHERE ${clauses.join(" AND ")}` : "", values };
}

router.get("/dashboard", async (req, res, next) => {
  try {
    const month = monthFilter(req.query.month) || bangkokMonth();
    const [[rooms]] = await pool.execute("SELECT COUNT(*) AS total FROM rooms");
    const [counts] = await pool.execute(
      `SELECT status, COUNT(*) AS total FROM meter_readings
       WHERE reading_month = ? GROUP BY status`,
      [month],
    );
    const [recent] = await pool.execute(
      `SELECT mr.id, r.room_number AS roomNumber, u.full_name AS residentName,
              mr.reading_month AS readingMonth, mr.current_value AS currentValue,
              mr.\`usage\` AS \`usage\`, mr.status, mr.submitted_at AS submittedAt
       FROM meter_readings mr JOIN rooms r ON r.id = mr.room_id
       JOIN users u ON u.id = r.user_id
       WHERE mr.reading_month = ? ORDER BY mr.submitted_at DESC LIMIT 8`,
      [month],
    );
    const byStatus = Object.fromEntries(counts.map((row) => [row.status, Number(row.total)]));
    const submitted = Object.values(byStatus).reduce((sum, count) => sum + count, 0);
    res.json({
      month,
      totalRooms: Number(rooms.total),
      submittedRooms: submitted,
      notSubmittedRooms: Math.max(0, Number(rooms.total) - submitted),
      pendingReviews: byStatus.pending || 0,
      approvedSubmissions: byStatus.approved || 0,
      rejectedSubmissions: byStatus.rejected || 0,
      recentSubmissions: recent,
    });
  } catch (error) {
    next(error);
  }
});

router.get("/readings", async (req, res, next) => {
  try {
    const filters = readingFilters(req.query);
    if (filters.error) return res.status(400).json({ message: filters.error });
    const page = pagination(req.query);
    if (!page) return res.status(400).json({ message: "หมายเลขหน้า หรือจำนวนรายการต่อหน้าที่ระบุไม่ถูกต้อง" });
    const { where, values } = filters;
    const [[count]] = await pool.execute(
      `SELECT COUNT(*) AS total FROM meter_readings mr
       JOIN rooms r ON r.id = mr.room_id JOIN users u ON u.id = r.user_id ${where}`,
      values,
    );
    const [rows] = await pool.execute(
      `SELECT mr.id, r.room_number AS roomNumber, u.full_name AS residentName,
              mr.reading_month AS readingMonth, mr.previous_value AS previousValue,
              mr.current_value AS currentValue, mr.\`usage\` AS \`usage\`, mr.status,
              mr.submitted_at AS submittedAt, mr.reviewed_at AS reviewedAt,
              mr.rejection_reason AS rejectionReason
       FROM meter_readings mr JOIN rooms r ON r.id = mr.room_id
       JOIN users u ON u.id = r.user_id ${where}
       ORDER BY mr.reading_month DESC, r.room_number ASC LIMIT ? OFFSET ?`,
      [...values, page.pageSize, page.offset],
    );
    res.json({
      items: rows.map((row) => ({ ...row, photoUrl: `/api/admin/readings/${row.id}/photo` })),
      total: Number(count.total),
      page: page.page,
      pageSize: page.pageSize,
    });
  } catch (error) {
    next(error);
  }
});

router.get("/reports/summary", async (req, res, next) => {
  try {
    const month = monthFilter(req.query.month);
    if (!month) return res.status(400).json({ message: "กรุณาระบุเดือนในรูปแบบ YYYY-MM" });
    const [rows] = await pool.execute(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(mr.\`usage\`), 0) AS totalUsage,
              SUM(mr.status = 'approved') AS approved,
              SUM(mr.status = 'pending') AS pending
       FROM meter_readings mr WHERE mr.reading_month = ?`,
      [month],
    );
    res.json({
      ...rows[0],
      total: Number(rows[0].total),
      totalUsage: Number(rows[0].totalUsage),
      approved: Number(rows[0].approved || 0),
      pending: Number(rows[0].pending || 0),
    });
  } catch (error) {
    next(error);
  }
});

router.get("/readings/:id", async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `SELECT mr.id, r.room_number AS roomNumber, u.full_name AS residentName,
              mr.reading_month AS readingMonth, mr.previous_value AS previousValue,
              mr.current_value AS currentValue, mr.\`usage\` AS \`usage\`, mr.status,
              mr.submitted_at AS submittedAt, mr.reviewed_at AS reviewedAt,
              mr.rejection_reason AS rejectionReason
       FROM meter_readings mr JOIN rooms r ON r.id = mr.room_id
       JOIN users u ON u.id = r.user_id WHERE mr.id = ?`,
      [req.params.id],
    );
    if (!rows[0]) return res.status(404).json({ message: "ไม่พบรายการมิเตอร์" });
    res.json({ ...rows[0], photoUrl: `/api/admin/readings/${rows[0].id}/photo` });
  } catch (error) {
    next(error);
  }
});

router.get("/readings/:id/photo", async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      "SELECT image_path FROM meter_readings WHERE id = ?",
      [req.params.id],
    );
    if (!rows[0]) return res.status(404).json({ message: "ไม่พบภาพมิเตอร์" });
    res.sendFile(path.join(uploadDirectory, path.basename(rows[0].image_path)));
  } catch (error) {
    next(error);
  }
});

router.patch("/readings/:id/approve", async (req, res, next) => {
  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [targets] = await connection.execute(
      `SELECT id, room_id AS roomId, reading_month AS readingMonth,
              previous_value AS previousValue, current_value AS currentValue, status
       FROM meter_readings WHERE id = ? FOR UPDATE`,
      [req.params.id],
    );
    const target = targets[0];
    if (!target || target.status !== "pending") {
      await connection.rollback();
      return res.status(409).json({ message: "รายการนี้ไม่อยู่ในสถานะรอตรวจสอบ" });
    }

    await connection.execute("SELECT id FROM rooms WHERE id = ? FOR UPDATE", [target.roomId]);
    const [previousRows] = await connection.execute(
      `SELECT reading_month AS readingMonth, current_value AS currentValue
       FROM meter_readings
       WHERE room_id = ? AND status = 'approved' AND reading_month < ?
       ORDER BY reading_month DESC LIMIT 1`,
      [target.roomId, target.readingMonth],
    );
    const expectedPrevious = Number(previousRows[0]?.currentValue ?? 0);
    if (Number(target.previousValue) !== expectedPrevious) {
      await connection.rollback();
      const previousLabel = previousRows[0]
        ? `รอบ ${previousRows[0].readingMonth} (${expectedPrevious} หน่วย)`
        : "ค่าเริ่มต้น 0 หน่วย";
      return res.status(409).json({
        message: `อนุมัติไม่ได้: เลขครั้งก่อนของรายการนี้ไม่ตรงกับ ${previousLabel} กรุณาตรวจสอบลำดับรายการของห้อง`,
      });
    }
    const [nextRows] = await connection.execute(
      `SELECT reading_month AS readingMonth
       FROM meter_readings
       WHERE room_id = ? AND status = 'approved' AND reading_month > ?
       ORDER BY reading_month ASC LIMIT 1`,
      [target.roomId, target.readingMonth],
    );
    if (nextRows[0]) {
      await connection.rollback();
      return res.status(409).json({
        message: `อนุมัติไม่ได้: มีรายการรอบ ${nextRows[0].readingMonth} ที่อนุมัติแล้ว กรุณาอนุมัติรายการตามลำดับเดือน`,
      });
    }

    const [result] = await connection.execute(
      `UPDATE meter_readings SET status = 'approved', reviewed_at = NOW(),
              reviewed_by = ?, rejection_reason = NULL
       WHERE id = ? AND status = 'pending'`,
      [req.session.user.id, req.params.id],
    );
    if (!result.affectedRows) {
      await connection.rollback();
      return res.status(409).json({ message: "รายการนี้ไม่อยู่ในสถานะรอตรวจสอบ" });
    }
    await connection.commit();
    res.json({ message: "อนุมัติรายการเรียบร้อยแล้ว" });
  } catch (error) {
    if (connection) await connection.rollback();
    next(error);
  } finally {
    if (connection) connection.release();
  }
});

router.patch("/readings/:id/reject", async (req, res, next) => {
  try {
    const reason = typeof req.body.reason === "string" ? req.body.reason.trim() : "";
    if (!reason || reason.length > 500) {
      return res.status(400).json({ message: "กรุณาระบุเหตุผลการไม่อนุมัติ (ไม่เกิน 500 ตัวอักษร)" });
    }
    const [result] = await pool.execute(
      `UPDATE meter_readings SET status = 'rejected', reviewed_at = NOW(),
              reviewed_by = ?, rejection_reason = ?
       WHERE id = ? AND status = 'pending'`,
      [req.session.user.id, reason, req.params.id],
    );
    if (!result.affectedRows) {
      return res.status(409).json({ message: "รายการนี้ไม่อยู่ในสถานะรอตรวจสอบ" });
    }
    res.json({ message: "บันทึกผลการไม่อนุมัติเรียบร้อยแล้ว" });
  } catch (error) {
    next(error);
  }
});

router.get("/reports/export", async (req, res, next) => {
  try {
    const month = monthFilter(req.query.month);
    if (!month) return res.status(400).json({ message: "กรุณาระบุเดือนในรูปแบบ YYYY-MM" });
    const [rows] = await pool.execute(
      `SELECT r.room_number AS 'ห้อง', u.full_name AS 'ผู้พักอาศัย',
              mr.reading_month AS 'รอบบิล', mr.previous_value AS 'เลขครั้งก่อน',
              mr.current_value AS 'เลขปัจจุบัน', mr.\`usage\` AS 'ปริมาณการใช้น้ำ',
              mr.status AS 'สถานะ', mr.submitted_at AS 'วันที่ส่ง'
       FROM rooms r JOIN users u ON u.id = r.user_id
       LEFT JOIN meter_readings mr ON mr.room_id = r.id AND mr.reading_month = ?
       ORDER BY r.room_number`,
      [month],
    );
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("รายงานมิเตอร์");
    worksheet.columns = rows.length
      ? Object.keys(rows[0]).map((header) => ({ header, key: header, width: 22 }))
      : ["ห้อง", "ผู้พักอาศัย", "รอบบิล", "เลขครั้งก่อน", "เลขปัจจุบัน", "ปริมาณการใช้น้ำ", "สถานะ", "วันที่ส่ง"]
        .map((header) => ({ header, key: header, width: 22 }));
    worksheet.addRows(rows);
    worksheet.getRow(1).font = { bold: true };
    const buffer = await workbook.xlsx.writeBuffer();
    res.setHeader("Content-Disposition", `attachment; filename="meter-report-${month}.xlsx"`);
    res.type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet").send(buffer);
  } catch (error) {
    next(error);
  }
});

router.get("/residents", async (_req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `SELECT u.id, u.username, u.full_name AS name, u.phone, u.is_active AS isActive,
              r.id AS roomId, r.room_number AS roomNumber
       FROM users u LEFT JOIN rooms r ON r.user_id = u.id
       WHERE u.role = 'resident' ORDER BY r.room_number`,
    );
    res.json(rows.map((row) => ({ ...row, isActive: Boolean(row.isActive) })));
  } catch (error) {
    next(error);
  }
});

router.post("/residents", async (req, res, next) => {
  let connection;
  try {
    const { username, password, name, phone, roomNumber } = req.body;
    if (![username, password, name, roomNumber].every((value) => typeof value === "string" && value.trim()) ||
        username.trim().length > 100 || password.length < 8 || password.length > 200 ||
        name.trim().length > 150 || roomNumber.trim().length > 20 ||
        (phone !== undefined && (typeof phone !== "string" || phone.length > 30))) {
      return res.status(400).json({ message: "ข้อมูลไม่ครบถ้วน หรือมีรูปแบบไม่ถูกต้อง (รหัสผ่านอย่างน้อย 8 ตัวอักษร)" });
    }
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const passwordHash = await bcrypt.hash(password, 12);
    const [userResult] = await connection.execute(
      `INSERT INTO users (username, password_hash, role, full_name, phone)
       VALUES (?, ?, 'resident', ?, ?)`,
      [username.trim(), passwordHash, name.trim(), phone?.trim() || null],
    );
    await connection.execute(
      "INSERT INTO rooms (room_number, user_id) VALUES (?, ?)",
      [roomNumber.trim(), userResult.insertId],
    );
    await connection.commit();
    res.status(201).json({ id: userResult.insertId, username: username.trim(), name: name.trim(), roomNumber: roomNumber.trim() });
  } catch (error) {
    if (connection) await connection.rollback();
    if (error.code === "ER_DUP_ENTRY") return res.status(409).json({ message: "ชื่อผู้ใช้หรือเลขห้องนี้ถูกใช้งานแล้ว" });
    next(error);
  } finally {
    if (connection) connection.release();
  }
});

router.patch("/residents/:id", async (req, res, next) => {
  let connection;
  try {
    const { name, phone, roomNumber, isActive, password } = req.body;
    if ((name !== undefined && (typeof name !== "string" || !name.trim() || name.trim().length > 150)) ||
        (phone !== undefined && (typeof phone !== "string" || phone.length > 30)) ||
        (roomNumber !== undefined && (typeof roomNumber !== "string" || !roomNumber.trim() || roomNumber.trim().length > 20)) ||
        (isActive !== undefined && typeof isActive !== "boolean") ||
        (password !== undefined && (typeof password !== "string" || password.length < 8 || password.length > 200))) {
      return res.status(400).json({ message: "ข้อมูลที่แก้ไขมีรูปแบบไม่ถูกต้อง" });
    }
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [users] = await connection.execute(
      "SELECT id FROM users WHERE id = ? AND role = 'resident' FOR UPDATE",
      [req.params.id],
    );
    if (!users[0]) {
      await connection.rollback();
      return res.status(404).json({ message: "ไม่พบผู้พักอาศัย" });
    }
    const fields = [];
    const values = [];
    if (name !== undefined) { fields.push("full_name = ?"); values.push(name.trim()); }
    if (phone !== undefined) { fields.push("phone = ?"); values.push(phone.trim() || null); }
    if (isActive !== undefined) { fields.push("is_active = ?"); values.push(isActive); }
    if (password !== undefined) { fields.push("password_hash = ?"); values.push(await bcrypt.hash(password, 12)); }
    if (fields.length) {
      await connection.execute(`UPDATE users SET ${fields.join(", ")} WHERE id = ?`, [...values, req.params.id]);
    }
    if (roomNumber !== undefined) {
      const [roomRows] = await connection.execute("SELECT id FROM rooms WHERE user_id = ?", [req.params.id]);
      if (roomRows[0]) {
        await connection.execute("UPDATE rooms SET room_number = ? WHERE id = ?", [roomNumber.trim(), roomRows[0].id]);
      } else {
        await connection.execute("INSERT INTO rooms (room_number, user_id) VALUES (?, ?)", [roomNumber.trim(), req.params.id]);
      }
    }
    await connection.commit();
    res.json({ message: "บันทึกข้อมูลผู้พักอาศัยเรียบร้อยแล้ว" });
  } catch (error) {
    if (connection) await connection.rollback();
    if (error.code === "ER_DUP_ENTRY") return res.status(409).json({ message: "เลขห้องนี้ถูกใช้งานแล้ว" });
    next(error);
  } finally {
    if (connection) connection.release();
  }
});

router.get("/settings", async (_req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `SELECT reading_month AS readingMonth,
              DATE_FORMAT(start_date, '%Y-%m-%d') AS startDate,
              DATE_FORMAT(deadline, '%Y-%m-%d') AS deadline,
              is_open AS isOpen FROM meter_settings ORDER BY reading_month DESC LIMIT 12`,
    );
    res.json(rows.map((row) => ({ ...row, isOpen: Boolean(row.isOpen) })));
  } catch (error) {
    next(error);
  }
});

router.put("/settings/:month", async (req, res, next) => {
  try {
    const { startDate, deadline, isOpen } = req.body;
    const month = monthFilter(req.params.month);
    if (!month || typeof startDate !== "string" || typeof deadline !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(deadline) ||
        startDate > deadline || typeof isOpen !== "boolean") {
      return res.status(400).json({ message: "กรุณาตรวจสอบช่วงเวลาและสถานะการเปิดรับ" });
    }
    await pool.execute(
      `INSERT INTO meter_settings (reading_month, start_date, deadline, is_open)
       VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE
       start_date = VALUES(start_date), deadline = VALUES(deadline), is_open = VALUES(is_open)`,
      [month, startDate, deadline, isOpen],
    );
    res.json({ message: "บันทึกการตั้งค่ารอบมิเตอร์เรียบร้อยแล้ว" });
  } catch (error) {
    next(error);
  }
});

export default router;
