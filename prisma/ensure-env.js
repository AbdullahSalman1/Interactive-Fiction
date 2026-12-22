// First step of `npm run setup`: creates .env from .env.example when it is
// missing. An existing .env is never overwritten.
import { copyFileSync, existsSync } from "node:fs";

if (existsSync(".env") === false) {
  copyFileSync(".env.example", ".env");
  console.log("Created .env from .env.example");
}
