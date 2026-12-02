import pool from "../db.js";

async function requireActiveAccount(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ message: "กรุณาเข้าสู่ระบบ" });
  }
  try {
    const [rows] = await pool.execute(
      "SELECT is_active FROM users WHERE id = ?",
      [req.session.user.id],
    );
    if (!rows[0] || !rows[0].is_active) {
      return req.session.destroy((error) => {
        if (error) return next(error);
        res.clearCookie("water.sid");
        res.status(401).json({ message: "บัญชีนี้ถูกปิดใช้งาน กรุณาติดต่อผู้ดูแลระบบ" });
      });
    }
    next();
  } catch (error) {
    next(error);
  }
}

export function requireAuth(req, res, next) {
  return requireActiveAccount(req, res, next);
}

export function requireRole(role) {
  return (req, res, next) => {
    if (!req.session.user) {
      return res.status(401).json({ message: "กรุณาเข้าสู่ระบบ" });
    }
    if (req.session.user.role !== role) {
      return res.status(403).json({ message: "คุณไม่มีสิทธิ์เข้าถึงข้อมูลนี้" });
    }
    return requireActiveAccount(req, res, next);
  };
}
