# ระบบจัดการมิเตอร์น้ำอาคารพักอาศัย

เว็บแอปพลิเคชันภาษาไทยสำหรับให้ผู้พักอาศัยส่งเลขมิเตอร์และภาพถ่าย พร้อมเครื่องมือให้ผู้ดูแลตรวจสอบ จัดการบัญชี และส่งออกรายงาน Excel

## โครงสร้าง

- `server.js`, `src/` — REST API ด้วย Express, MySQL, session authentication และ Multer
- `schema.sql` — โครงสร้างฐานข้อมูล MySQL และ session store
- `frontend/` — React + Vite + Tailwind CSS
- `uploads/` — ภาพมิเตอร์ที่อัปโหลด (ไม่ถูกเปิดเป็น static/public)

## เริ่มใช้งานในเครื่อง

1. ติดตั้ง Node.js 18 ขึ้นไป และ MySQL 8 ขึ้นไป
2. สร้างฐานข้อมูลและตาราง:

   ```powershell
   mysql -u root -p < schema.sql
   ```

3. คัดลอก `.env.example` เป็น `.env` แล้วกำหนดค่า MySQL และ `SESSION_SECRET` ที่สุ่มยาวอย่างน้อย 32 ตัวอักษร หากไม่มี `.env` ระบบจะอ่าน `connectdb.env` ที่มีอยู่ในเครื่องโดยอัตโนมัติ (ไฟล์นี้ถูกยกเว้นจาก Git)
4. ติดตั้ง dependencies และเพิ่มข้อมูลตัวอย่าง:

   ```powershell
   npm install
   npm run seed
   Set-Location frontend
   npm install
   ```

   `npm run seed` สร้างบัญชีตัวอย่าง 40 ห้อง และใช้ได้เฉพาะสภาพแวดล้อมที่ไม่ใช่ production

    หากต้องการชุดทดสอบขนาดเล็กในฐานข้อมูลว่าง ให้รัน `npm run seed:test-data` จากโฟลเดอร์ backend แทน โดยจะสร้างข้อมูล 10 รายการต่อหนึ่งตารางข้อมูลหลักทั้ง 5 ตาราง และหยุดโดยไม่เขียนข้อมูลหากพบข้อมูลเดิม บัญชีคือ `admin` / `admin12345` และ `room101` ถึง `room109` / `resident123`; ภาพมิเตอร์ใช้ภาพตัวอย่างเดียวกัน ตาราง `sessions` ไม่ถูก seed เพราะระบบสร้างข้อมูล session ตอนเข้าสู่ระบบ

5. เปิด terminal แรกจากโฟลเดอร์ backend:

   ```powershell
   npm run dev
   ```

6. เปิด terminal ที่สองใน `frontend`:

   ```powershell
   npm run dev
   ```

7. เปิด `http://localhost:5173`

บัญชีตัวอย่าง: ผู้ดูแล `admin` / `admin12345`; ผู้พักอาศัย `room101` ถึง `room140` / `resident123` โปรดเปลี่ยนรหัสผ่านก่อนนำระบบไปใช้งานจริง

## การเชื่อมต่อฐานข้อมูลและ API

หาก MySQL แสดงข้อผิดพลาด `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED` ให้เปิด TLS โดยเพิ่ม `DB_SSL=true` ในไฟล์ environment แล้วลองเชื่อมต่อใหม่ ระบบจะตรวจสอบใบรับรองของเซิร์ฟเวอร์ หากเซิร์ฟเวอร์ใช้ CA เฉพาะ ให้กำหนด `DB_SSL_CA` เป็น path ของไฟล์ CA ที่เชื่อถือได้ด้วย อย่าเปิด `allowPublicKeyRetrieval` บนการเชื่อมต่อที่ไม่มี TLS

Frontend ใช้ REST API จริงที่ `/api` และส่ง session cookie แบบ `HttpOnly` ผ่าน Vite proxy ในโหมดพัฒนา เมื่อต้องทดลองหน้าจอโดยไม่มี MySQL ให้เลือก “ตัวอย่างผู้ดูแล” หรือ “ตัวอย่างผู้พักอาศัย” ที่หน้าเข้าสู่ระบบ โหมดตัวอย่างเก็บการเปลี่ยนแปลงไว้ในหน่วยความจำของหน้าเว็บเท่านั้น และไม่ได้สำรองข้อมูล API หรือฐานข้อมูล

ตรวจสอบ API ได้ที่ `GET /api/health` เส้นทางหลัก:

- `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/session`
- `GET /api/resident/profile`, `/meter/current`, `/meter/history`; `POST /api/resident/meter/submit`
- `GET /api/admin/dashboard`, `/readings`, `/readings/:id`, `/reports/summary`, `/reports/export`
- `PATCH /api/admin/readings/:id/approve`, `/reject`
- `GET/POST/PATCH /api/admin/residents`
- `GET /api/admin/settings`, `PUT /api/admin/settings/:month`

รายการ `GET /api/admin/readings` รองรับตัวกรอง `month`, `status`, `room`, `search` และการแบ่งหน้าด้วย `page` (เริ่มที่ 1) กับ `pageSize` (ค่าเริ่มต้น 50, สูงสุด 100) โดยส่งกลับ `items`, `total`, `page` และ `pageSize` ส่วน `GET /api/admin/reports/summary?month=YYYY-MM` สรุปยอดจากรายการทั้งรอบโดยไม่ขึ้นกับหน้าที่กำลังแสดง

อัปโหลดได้เฉพาะ JPEG, PNG หรือ WEBP ที่ขนาดไม่เกิน 5 MB และตรวจสอบ signature ของไฟล์ด้วย ภาพให้บริการผ่านเส้นทางที่ต้องเข้าสู่ระบบและตรวจสอบสิทธิ์ ห้องพักหนึ่งห้องส่งได้หนึ่งรายการต่อเดือน; เมื่อถูกปฏิเสธสามารถส่งข้อมูลแก้ไขในรายการเดิมได้

## เตรียมใช้งานจริง

- ตั้ง `NODE_ENV=production`, `SESSION_SECRET` แบบสุ่มที่มีความยาวอย่างน้อย 32 ตัวอักษร และค่า `DB_*` ให้ครบ
- ตั้ง `CLIENT_ORIGIN` เป็น origin ของเว็บจริง เปิด HTTPS และตั้งค่า backup ฐานข้อมูล/โฟลเดอร์ภาพ
- สร้าง frontend ด้วย `npm --prefix frontend run build` และรัน API ด้วย `npm start`; Express จะให้บริการ `frontend/dist` ในโหมด production
- บัญชี seed มีรหัสผ่านสาธิตและไม่ควรใช้ใน production
