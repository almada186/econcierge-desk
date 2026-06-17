// Orquestador de desarrollo: levanta `next dev` y el worker de escalado en
// paralelo con un solo comando (`npm run dev:all`), sin dependencias externas.
// Si cualquiera de los dos procesos muere, se derriba el otro limpiamente.
import { spawn } from "node:child_process";

const npx = process.platform === "win32" ? "npx.cmd" : "npx";

const procs = [
  { name: "next  ", color: "\x1b[36m", cmd: npx, args: ["next", "dev"] },
  { name: "escala", color: "\x1b[33m", cmd: process.execPath, args: ["scripts/escalation-worker.mjs"] },
];

const children = [];
let shuttingDown = false;

function shutdown(code) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const c of children) {
    try {
      c.kill();
    } catch {
      /* ya muerto */
    }
  }
  process.exit(code ?? 0);
}

for (const p of procs) {
  const child = spawn(p.cmd, p.args, { stdio: ["inherit", "pipe", "pipe"], shell: false });
  children.push(child);

  const prefix = `${p.color}[${p.name}]\x1b[0m `;
  const pipe = (stream, out) => {
    let buf = "";
    stream.on("data", (chunk) => {
      buf += chunk.toString();
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      for (const line of lines) out.write(prefix + line + "\n");
    });
  };
  pipe(child.stdout, process.stdout);
  pipe(child.stderr, process.stderr);

  child.on("exit", (code) => {
    if (!shuttingDown) {
      console.log(`${prefix}proceso terminó (code ${code}); deteniendo el resto…`);
      shutdown(code ?? 0);
    }
  });
}

for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => shutdown(0));
