const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { createServer } = require("node:net");
const { resolve } = require("node:path");
const { setTimeout: delay } = require("node:timers/promises");
const { TEST_DATABASE } = require("../config/testEnv");
const { withFixture } = require("./helpers/testDatabase");
const { seedDemoAccounts } = require("../seedDemo");

const frontend = resolve(__dirname, "../../frontend");
const backend = resolve(__dirname, "..");

function start(cwd, args, env) {
  const child = spawn(process.execPath, args, {
    cwd, windowsHide: true, stdio: "inherit", env: { ...process.env, ...env },
  });
  return { child, exit: once(child, "exit") };
}

async function stop({ child, exit }) {
  if (child.exitCode === null && child.signalCode === null) child.kill();
  await exit;
}

async function availablePort() {
  const server = createServer();
  server.listen(0, "localhost");
  await once(server, "listening");
  const { port } = server.address();
  await new Promise(resolve => server.close(resolve));
  return port;
}

async function ready(server, url, valid = () => true) {
  for (let attempt = 0; attempt < 80; attempt++) {
    if (server.child.exitCode !== null) throw new Error("Test server exited before startup.");
    const response = await fetch(url, { signal: AbortSignal.timeout(1000) }).catch(() => null);
    if (response?.ok && await valid(response)) return;
    await delay(250);
  }
  throw new Error("Test server did not become ready at " + url);
}

withFixture(async connection => {
  const accounts = await seedDemoAccounts(connection, { phase2: true });
  const [[term]] = await connection.query("SELECT semester,start_date FROM academic_terms WHERE term_status='Current'");
  await connection.execute("UPDATE sections SET semester=? WHERE section_id IN ('NSP2-DRAFT','NSP2-PUBLISHED')", [term.semester]);
  await connection.execute("UPDATE published_grades SET semester=? WHERE section_id='NSP2-PUBLISHED'", [term.semester]);
  await connection.execute("UPDATE attendance_sessions SET session_date=? WHERE section_id='NSP2-DRAFT'", [term.start_date]);
  const port = await availablePort();
  const api = "http://localhost:" + port;
  const express = start(backend, ["server.js"], {
    NODE_ENV: "test", PORT: String(port),
    FRONTEND_ORIGIN: "http://localhost:5310",
  });
  const origin = "http://localhost:5310";
  try {
    await ready(express, api + "/api/health", async response => (await response.json()).database === TEST_DATABASE);
    const vite = start(frontend, ["node_modules/vite/bin/vite.js", "--mode", "phase3-e2e", "--host", "localhost", "--port", "5310", "--strictPort"], {
      VITE_API_URL: api + "/api", NODE_ENV: "development",
    });
    try {
      await ready(vite, origin);
      const playwright = start(frontend, ["node_modules/@playwright/test/cli.js", "test"], {
        NORTHSTAR_BROWSER_FIXTURES: JSON.stringify(accounts), NORTHSTAR_BROWSER_ORIGIN: origin,
      });
      const [code] = await playwright.exit;
      process.exitCode = code ?? 1;
    } finally {
      await stop(vite);
    }
  } finally {
    await stop(express);
  }
}).catch(error => {
  console.error(error.code === "ERR_ASSERTION" ? error.message : error.code || error.message);
  process.exitCode = 1;
});
