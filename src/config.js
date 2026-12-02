import dotenv from "dotenv";
import fs from "node:fs";

const environmentFile = process.env.ENV_FILE ||
  (fs.existsSync(".env") ? ".env" : "connectdb.env");
dotenv.config({ path: environmentFile });
