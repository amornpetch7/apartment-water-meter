import "./src/config.js";
import bcrypt from "bcryptjs";
import pool from "./src/db.js";
import { bangkokMonth } from "./src/time.js";

if (process.env.NODE_ENV === "production") {
  throw new Error("ไม่อนุญาตให้สร้างบัญชีตัวอย่างใน production");
}

const adminHash = await bcrypt.hash("admin12345", 12);
await pool.execute(
  `INSERT IGNORE INTO users (username, password_hash, role, full_name)
   VALUES ('admin', ?, 'admin', 'ผู้ดูแลระบบ')`,
  [adminHash],
);

for (let room = 101; room <= 140; room += 1) {
  const username = `room${room}`;
  const passwordHash = await bcrypt.hash("resident123", 10);
  await pool.execute(
    `INSERT IGNORE INTO users (username, password_hash, role, full_name, phone)
     VALUES (?, ?, 'resident', ?, NULL)`,
    [username, passwordHash, `ผู้พักอาศัย ห้อง ${room}`],
  );
  const [users] = await pool.execute("SELECT id FROM users WHERE username = ?", [username]);
  await pool.execute(
    "INSERT IGNORE INTO rooms (room_number, user_id) VALUES (?, ?)",
    [String(room), users[0].id],
  );
}

const month = bangkokMonth();
const startDate = `${month}-01`;
const [year, monthNumber] = month.split("-").map(Number);
const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
const deadline = `${month}-${String(lastDay).padStart(2, "0")}`;
await pool.execute(
  `INSERT IGNORE INTO meter_settings (reading_month, start_date, deadline, is_open)
   VALUES (?, ?, ?, TRUE)`,
  [month, startDate, deadline],
);

console.log("สร้างข้อมูลตัวอย่าง 40 ห้องเรียบร้อยแล้ว");
console.log("ผู้ดูแล: admin / admin12345");
console.log("ผู้พักอาศัย: room101 ถึง room140 / resident123");
await pool.end();
