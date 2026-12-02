import { Router } from "express";
import bcrypt from "bcryptjs";
import pool from "../db.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.post("/login", async (req, res, next) => {
  try {
    const username = typeof req.body.username === "string" ? req.body.username.trim() : "";
    const password = typeof req.body.password === "string" ? req.body.password : "";
    if (!username || !password || username.length > 100 || password.length > 200) {
      return res.status(400).json({ message: "กรุณากรอกชื่อผู้ใช้และรหัสผ่านให้ถูกต้อง" });
    }

    const [rows] = await pool.execute(
      `SELECT u.id, u.username, u.password_hash, u.role, u.full_name,
              u.is_active, r.room_number
       FROM users u LEFT JOIN rooms r ON r.user_id = u.id
       WHERE u.username = ? LIMIT 1`,
      [username],
    );
    const user = rows[0];
    if (!user || !user.is_active || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ message: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง" });
    }

    req.session.regenerate((error) => {
      if (error) return next(error);
      req.session.user = {
        id: user.id,
        username: user.username,
        role: user.role,
        name: user.full_name,
        roomNumber: user.room_number,
      };
      req.session.save((saveError) => {
        if (saveError) return next(saveError);
        res.json({ user: req.session.user });
      });
    });
  } catch (error) {
    next(error);
  }
});

router.post("/logout", requireAuth, (req, res, next) => {
  req.session.destroy((error) => {
    if (error) return next(error);
    res.clearCookie("water.sid");
    res.status(204).end();
  });
});

router.get("/session", requireAuth, (req, res) => {
  res.json({ user: req.session.user });
});

export default router;
