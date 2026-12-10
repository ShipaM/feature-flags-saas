// Opens Swagger UI (/docs) in the default browser.
// The dev server must already be running: `npm run dev` in another terminal.
import { spawn } from "node:child_process";

const url = "http://localhost:3000/docs";

// Each OS has its own command for "open this URL in the default browser".
// On Windows `start` is built into cmd; the empty "" is the window title it expects first.
const [command, args] =
  process.platform === "win32"
    ? ["cmd", ["/c", "start", "", url]]
    : process.platform === "darwin"
      ? ["open", [url]]
      : ["xdg-open", [url]];

spawn(command, args, { stdio: "ignore", detached: true }).unref();
console.log(`Opening ${url}`);
