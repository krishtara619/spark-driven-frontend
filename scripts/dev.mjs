// `npm run dev`: console (5175) and driver page (5176) together, output prefixed, Ctrl+C stops both.
import { spawn } from "node:child_process";

const apps = [
  { name: "console", color: 36 },
  { name: "driver", color: 35 },
];

const children = apps.map(({ name, color }) => {
  const child = spawn(`npm run dev -w @spark/${name}`, { shell: true, stdio: ["inherit", "pipe", "pipe"] });
  const tag = `\x1b[${color}m[${name}]\x1b[0m `;
  const pipe = (stream, out) =>
    stream.on("data", (buf) => out.write(buf.toString().replace(/^(?=.)/gm, tag)));
  pipe(child.stdout, process.stdout);
  pipe(child.stderr, process.stderr);
  child.on("exit", (code) => {
    if (code) console.error(`${tag}exited with ${code}; stopping the other app`);
    stopAll(code ?? 0);
  });
  return child;
});

let stopping = false;
function stopAll(code) {
  if (stopping) return;
  stopping = true;
  for (const c of children) if (c.exitCode === null) c.kill();
  process.exitCode = code;
}

process.on("SIGINT", () => stopAll(0));
process.on("SIGTERM", () => stopAll(0));
