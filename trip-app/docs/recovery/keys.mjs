// Run locally in a private terminal. Never save or share the terminal output.
import { randomBytes, createHash } from "node:crypto";
const mode = process.argv[2];
if (!["owner", "profile"].includes(mode)) throw new Error("Choose owner or profile");
const key = randomBytes(mode === "owner" ? 10 : 16).toString("hex");
console.log(mode === "owner" ? "OWNER_HASH" : "RECOVERY_HASH", createHash("sha256").update(key).digest("hex"));
console.log(mode === "owner" ? "OWNER_CODE" : "PERSONAL_KEY", key);
