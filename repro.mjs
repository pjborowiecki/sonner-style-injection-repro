import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { chromium } from 'playwright';

const RUNS = 7;
const CPU_SLOWDOWN = 6;
const TYPES = { '.css': 'text/css', '.html': 'text/html', '.js': 'text/javascript' };

const server = createServer(async ({ url }, response) => {
  try {
    const body = await readFile(`dist${url}`);
    // The module arrives after the browser has painted the server's HTML, as on a real page.
    if (url.endsWith('.js')) await new Promise((resolve) => setTimeout(resolve, 300));
    response.writeHead(200, { 'content-type': TYPES[extname(url)] }).end(body);
  } catch {
    response.writeHead(404).end();
  }
}).listen(0);
const strictCsp = createServer(async ({ url }, response) => {
  try {
    const body = await readFile(`dist${url}`);
    response
      .writeHead(200, { 'content-security-policy': "default-src 'self'", 'content-type': TYPES[extname(url)] })
      .end(body);
  } catch {
    response.writeHead(404).end();
  }
}).listen(0);
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
const median = (values) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];

const measure = async (name) => {
  const page = await browser.newPage();
  const client = await page.context().newCDPSession(page);
  await client.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
  await browser.startTracing(page, { categories: ['devtools.timeline', 'blink.user_timing'] });
  await page.goto(`${origin}/${name}.html`);
  await page.waitForFunction(() => performance.getEntriesByName('sonner-loaded').length > 0);
  await page.waitForTimeout(500);
  const { traceEvents } = JSON.parse(await browser.stopTracing());
  await page.close();

  const loaded = traceEvents.find((event) => event.name === 'sonner-loaded');
  const styles = traceEvents.filter(
    ({ name: event, pid, ts }) => event === 'UpdateLayoutTree' && pid === loaded.pid && ts > loaded.ts,
  );

  return styles.reduce((sum, { dur }) => sum + dur, 0) / 1000;
};

const underStrictCsp = async (name) => {
  const page = await browser.newPage();
  let violations = 0;
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) violations += 1;
  });
  await page.goto(`http://127.0.0.1:${strictCsp.address().port}/${name}.html`);
  await page.waitForFunction(() => 'showToast' in globalThis);
  await page.evaluate(() => globalThis.showToast());
  await page.waitForSelector('[data-sonner-toast]', { state: 'attached' });
  await page.waitForTimeout(500);
  const padding = await page.locator('[data-sonner-toast]').evaluate((toast) => getComputedStyle(toast).padding);
  await page.close();

  return { violations, 'padding of the toast': padding };
};

const results = { injected: [], stylesheet: [] };
await measure('injected');
for (let run = 0; run < RUNS; run += 1) {
  for (const name of Object.keys(results)) results[name].push(await measure(name));
}

console.log(`Recalculate Style after Sonner's module has run, Chromium ${browser.version()}, ${CPU_SLOWDOWN}x CPU slowdown, ${RUNS} runs`);
for (const [name, runs] of Object.entries(results)) {
  console.log(`${name.padEnd(10)} median ${median(runs).toFixed(1)} ms (${Math.min(...runs).toFixed(1)}-${Math.max(...runs).toFixed(1)})`);
}

console.log("\nA toast under Content-Security-Policy: default-src 'self'");
for (const name of Object.keys(results)) console.log(name.padEnd(10), await underStrictCsp(name));

await browser.close();
server.close();
strictCsp.close();
