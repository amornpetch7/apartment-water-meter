import "./src/config.js";
import bcrypt from "bcryptjs";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pool from "./src/db.js";
import { bangkokMonth } from "./src/time.js";

if (process.env.NODE_ENV === "production") {
  throw new Error("ไม่อนุญาตให้สร้างข้อมูลทดสอบใน production");
}

const root = path.dirname(fileURLToPath(import.meta.url));
const uploadDirectory = path.join(root, "uploads");
const imageName = "sample-meter.svg";
const imagePath = path.join(uploadDirectory, imageName);
const sampleImage = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420">
  <rect width="640" height="420" fill="#eaf4fb"/>
  <rect x="72" y="52" width="496" height="316" rx="28" fill="#c8d6df"/>
  <rect x="126" y="102" width="388" height="214" rx="18" fill="#f8fcff" stroke="#7993a2" stroke-width="8"/>
  <text x="320" y="151" text-anchor="middle" font-family="sans-serif" font-size="24" fill="#446174">SAMPLE WATER METER</text>
  <rect x="174" y="180" width="292" height="78" rx="10" fill="#e9f4e3" stroke="#91a88b" stroke-width="3"/>
  <text x="320" y="232" text-anchor="middle" font-family="monospace" font-size="44" fill="#294a32">012345</text>
  <circle cx="320" cy="292" r="13" fill="#8ca7b4"/>
</svg>`;

const connection = await pool.getConnection();
try {
  await connection.beginTransaction();
  const [counts] = await connection.query(`
    SELECT
      (SELECT COUNT(*) FROM users) AS users,
      (SELECT COUNT(*) FROM rooms) AS rooms,
      (SELECT COUNT(*) FROM meter_readings) AS meter_readings,
      (SELECT COUNT(*) FROM notifications) AS notifications,
      (SELECT COUNT(*) FROM meter_settings) AS meter_settings
  `);
  const existing = Object.entries(counts[0]).filter(([, count]) => Number(count) !== 0);
  if (existing.length) {
    throw new Error(`ยกเลิกการสร้างข้อมูล: ตารางต่อไปนี้มีข้อมูลอยู่แล้ว ${existing.map(([table]) => table).join(", ")}`);
  }

  const accounts = [
    { username: "admin", password: "admin12345", role: "admin", name: "ผู้ดูแลระบบ", phone: null },
    ...Array.from({ length: 9 }, (_, index) => {
      const roomNumber = 101 + index;
      return {
        username: `room${roomNumber}`,
        password: "resident123",
        role: "resident",
        name: `ผู้พักอาศัย ห้อง ${roomNumber}`,
        phone: `08000000${String(roomNumber).slice(-3)}`,
      };
    }),
  ];
  const userIds = {};
  for (const account of accounts) {
    const passwordHash = await bcrypt.hash(account.password, account.role === "admin" ? 12 : 10);
    const [result] = await connection.execute(
      `INSERT INTO users (username, password_hash, role, full_name, phone)
       VALUES (?, ?, ?, ?, ?)`,
      [account.username, passwordHash, account.role, account.name, account.phone],
    );
    userIds[account.username] = result.insertId;
  }

  const roomIds = [];
  for (let index = 0; index < 10; index += 1) {
    const roomNumber = String(101 + index);
    const resident = index < 9 ? userIds[`room${roomNumber}`] : null;
    const [result] = await connection.execute(
      "INSERT INTO rooms (room_number, user_id) VALUES (?, ?)",
      [roomNumber, resident],
    );
    roomIds.push(result.insertId);
  }

  const monthDate = (offset) => {
    const [currentYear, currentMonth] = bangkokMonth().split("-").map(Number);
    const date = new Date(Date.UTC(currentYear, currentMonth - 1, 1));
    date.setUTCMonth(date.getUTCMonth() - offset);
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, "0");
    const lastDay = new Date(Date.UTC(year, date.getUTCMonth() + 1, 0)).getUTCDate();
    return {
      month: `${year}-${month}`,
      startDate: `${year}-${month}-01`,
      deadline: offset === 0 ? `${year}-${month}-10` : `${year}-${month}-${String(lastDay).padStart(2, "0")}`,
    };
  };
  const settings = Array.from({ length: 10 }, (_, index) => monthDate(9 - index));
  for (const [index, setting] of settings.entries()) {
    await connection.execute(
      `INSERT INTO meter_settings (reading_month, start_date, deadline, is_open)
       VALUES (?, ?, ?, ?)`,
      [setting.month, setting.startDate, setting.deadline, index === settings.length - 1],
    );
  }

  fs.mkdirSync(uploadDirectory, { recursive: true });
  if (!fs.existsSync(imagePath)) fs.writeFileSync(imagePath, sampleImage, "utf8");

  const currentMonth = settings[settings.length - 1].month;
  const previousMonth = settings[settings.length - 2].month;
  const statuses = ["pending", "approved", "rejected", "pending", "approved", "rejected", "pending", "approved", "pending"];
  for (let index = 0; index < 9; index += 1) {
    const previousValue = index === 0 ? 1225 : 800 + index * 120;
    const usage = 20 + index * 3;
    const status = statuses[index];
    await connection.execute(
      `INSERT INTO meter_readings
       (room_id, reading_month, previous_value, current_value, \`usage\`, image_path,
        status, submitted_at, reviewed_at, reviewed_by, rejection_reason)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        roomIds[index],
        currentMonth,
        previousValue,
        previousValue + usage,
        usage,
        imageName,
        status,
        new Date(Date.now() - index * 60 * 60 * 1000),
        status === "pending" ? null : new Date(),
        status === "pending" ? null : userIds.admin,
        status === "rejected" ? "ภาพตัวอย่างไม่ชัดเจน กรุณาตรวจสอบข้อมูล" : null,
      ],
    );
  }
  await connection.execute(
    `INSERT INTO meter_readings
     (room_id, reading_month, previous_value, current_value, \`usage\`, image_path,
      status, submitted_at, reviewed_at, reviewed_by, rejection_reason)
     VALUES (?, ?, ?, ?, ?, ?, 'approved', ?, ?, ?, NULL)`,
    [
      roomIds[0], previousMonth, 1190, 1225, 35, imageName,
      new Date(Date.now() - 31 * 24 * 60 * 60 * 1000),
      new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      userIds.admin,
    ],
  );

  const messages = [
    "กรุณาส่งเลขมิเตอร์ประจำเดือนนี้ภายในกำหนด",
    "มีรายการเลขมิเตอร์รอการตรวจสอบ",
    "เลขมิเตอร์ของคุณได้รับการอนุมัติแล้ว",
    "กรุณาตรวจสอบเหตุผลที่ไม่อนุมัติและส่งข้อมูลใหม่",
    "ใกล้ถึงวันปิดรับเลขมิเตอร์แล้ว",
    "ระบบบันทึกข้อมูลเลขมิเตอร์เรียบร้อยแล้ว",
    "มีการอัปเดตรอบการส่งเลขมิเตอร์",
    "กรุณาถ่ายภาพมิเตอร์ให้เห็นตัวเลขอย่างชัดเจน",
    "รายงานการใช้น้ำประจำเดือนพร้อมให้ตรวจสอบ",
    "ยินดีต้อนรับสู่ระบบจัดการมิเตอร์น้ำ",
  ];
  const recipientIds = [userIds.admin, ...Object.values(userIds).filter((id) => id !== userIds.admin)];
  for (let index = 0; index < 10; index += 1) {
    await connection.execute(
      "INSERT INTO notifications (user_id, message, is_read) VALUES (?, ?, ?)",
      [recipientIds[index % recipientIds.length], messages[index], index % 2 === 0],
    );
  }

  await connection.commit();
  console.log("สร้างข้อมูลทดสอบสำเร็จ: users, rooms, meter_readings, notifications และ meter_settings ตารางละ 10 รายการ");
  console.log("ผู้ดูแล: admin / admin12345");
  console.log("ผู้พักอาศัย: room101 ถึง room109 / resident123");
  console.log("ใช้ภาพตัวอย่างเดียวกัน: uploads/sample-meter.svg");
} catch (error) {
  await connection.rollback();
  throw error;
} finally {
  connection.release();
  await pool.end();
}
