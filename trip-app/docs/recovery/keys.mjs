// Run locally in a private terminal. Never save or share the terminal output.
import { randomBytes, createHash } from "node:crypto";
const hash = (value) => createHash("sha256").update(value).digest("hex");

switch (process.argv[2]) {
  case "owner": {
    const admin = randomBytes(32).toString("hex");
    const invite = hash("invite:" + admin);
    console.log("ADMIN_HASH", hash(admin));
    console.log("INVITE_HASH", hash(invite));
    console.log("PRIVATE_PATH", "/t/" + admin);
    break;
  }
  case "profile": {
    const key = randomBytes(16).toString("hex");
    console.log("RECOVERY_HASH", hash(key));
    console.log("PERSONAL_KEY", key);
    break;
  }
  default:
    throw new Error("Choose owner or profile");
}
