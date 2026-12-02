import "./config.js";
import { readFileSync } from "node:fs";
import mysql from "mysql2/promise";

const sslSetting = process.env.DB_SSL?.toLowerCase();
if (sslSetting && sslSetting !== "true" && sslSetting !== "false") {
  throw new Error("DB_SSL must be set to true or false");
}

if (process.env.DB_SSL_CA && sslSetting !== "true") {
  throw new Error("DB_SSL_CA can only be used when DB_SSL=true");
}

const ssl = sslSetting === "true"
  ? {
      rejectUnauthorized: true,
      ...(process.env.DB_SSL_CA ? { ca: readFileSync(process.env.DB_SSL_CA) } : {}),
    }
  : undefined;

const pool = mysql.createPool({
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  timezone: "Z",
  decimalNumbers: true,
});

export default pool;
