import { chromium } from "@playwright/test";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { stat } from "node:fs/promises";

const server = await createServer({ server: { host: "127.0.0.1", port: 5187 },
  plugins: [{name: "chart-test", enforce: "pre", transform(code,id) {
    if (id.endsWith("/src/main.jsx")) return `
      import React from 'react';
      import {createRoot} from 'react-dom/client';
      import Charts from './pages/StudentCharts.jsx';
      import './index.css';
      createRoot(document.querySelector('#root')).render(<Charts semester="Current"/>);`;
  }}] });
await server.listen();
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.TIMETABLE_BROWSER });
  const page = await browser.newPage();
  page.setDefaultTimeout(12000);
  page.on("pageerror", console.error);
  await page.route("**/student/*-summary*", route => route.fulfill({ json: { success: true,
    rows: Array.from({length: 6}, (_, i) => route.request().url().includes("attendance")
      ? { code: "QA101", section:i+1, semester:"Current", present:24, absent:2, remaining:4, planned:30, percentage:92.3 }
      : { semester:"Term " + i, gpa:3, cgpa:3+i/10, earned:3, cumulativeEarned:3*(i+1) }) } }));
  await page.goto(server.resolvedUrls.local[0]);
  await page.locator("canvas").nth(1).waitFor();
  for (const width of [1280, 390]) {
    await page.setViewportSize({width,height:900});
    await page.waitForTimeout(650);
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth &&
      [...document.querySelectorAll("canvas")].every(c => c.width > 600 && c.toDataURL().length > 5000)));
  }
  for (const section of await page.locator("section").all()) {
    for (const format of ["PNG","PDF","CSV"]) {
      await section.locator("summary").click();
      const pending = page.waitForEvent("download");
      await section.getByText(new RegExp(format)).click();
      const download = await pending;
      assert((await stat(await download.path())).size > 100);
    }
    await section.locator("summary").click();
    await section.getByText("View fullscreen").click();
    await section.getByText("Exit fullscreen").waitFor({state:"attached"});
    await section.locator("summary").click();
    await section.getByText("Exit fullscreen").click();
  }
  console.log("Both chart sizes, fullscreen, PNG, PDF and CSV passed");
} finally {
  await browser?.close();
  await server.close();
}
