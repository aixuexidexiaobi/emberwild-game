// Emberwild entrypoint for make.fun's best-survival-game bounty.
//
// What it does, with nothing but the Node standard library:
//   1. Drives headless Chromium over CDP and captures four staged moments of
//      the game (day gathering, dusk camp, night wolves, dawn feast) as JPEG
//      screenshots into screenshots/. The game is loaded straight from disk
//      (file://), so no server is needed.
//   2. Copies game/ and screenshots/ into the output directory and writes
//      out/dossier.json with the competition's own buildDossier.
//
// Run it with: MAKEFUN_OUTPUT_DIR=out node main.ts

import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, cpSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || 'out';
const seed = process.env.EMBERWILD_SEED || '20261130';

const SCENES = [
  { scene: 'day-gather', file: '1-day-gather.jpg' },
  { scene: 'dusk-camp', file: '2-dusk-camp.jpg' },
  { scene: 'night-wolves', file: '3-night-wolves.jpg' },
  { scene: 'dawn-feast', file: '4-dawn-feast.jpg' },
];

// How long a staged scene gets to settle (first frame, fire flicker, HUD)
// before the screenshot is taken.
const SCENE_SETTLE_MS = 1600;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function chromePath(): string {
  if (process.env.CHROME_BIN) return process.env.CHROME_BIN;
  for (const candidate of ['/opt/meta-chromium/chrome', '/usr/bin/chromium', '/usr/bin/google-chrome']) {
    if (existsSync(candidate)) return candidate;
  }
  return 'chromium';
}

// This Chromium build is the Hatch CVM build: it refuses to start unless
// the WebGL domain policy is supplied on the command line, so those two
// flags travel with every launch. Launched directly (no sandbox wrapper),
// its DevTools endpoint answers on the debugging port.
const WEBGL_DOMAINS_FILE = '/var/lib/hatch-browser/rootfs-base/usr/share/hatch/chromium/webgl-allowed-domains.txt';
const WEBGL_DOMAINS_SHA256 = '8097045f0459c96c4cdc76e3a1af4e0f43f640b4b59c43d6db35e3641c0264c6';

function launchChrome(debugPort: number, profileDir: string): ChildProcess {
  const chrome = spawn(
    chromePath(),
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      `--hatch-webgl-allowed-domains-file=${WEBGL_DOMAINS_FILE}`,
      `--hatch-webgl-allowed-domains-sha256=${WEBGL_DOMAINS_SHA256}`,
      '--allow-file-access-from-files',
      `--remote-debugging-port=${debugPort}`,
      `--user-data-dir=${profileDir}`,
      '--window-size=960,760',
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  return chrome;
}

async function listTargets(debugPort: number): Promise<{ webSocketDebuggerUrl: string; type: string }[]> {
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
      if (res.ok) return (await res.json()) as { webSocketDebuggerUrl: string; type: string }[];
    } catch {
      // Chrome is still starting; retry.
    }
    await sleep(200);
  }
  throw new Error('Chromium DevTools did not answer');
}

class Cdp {
  private ws: WebSocket;
  private nextId = 1;
  private pending = new Map<number, { resolve: (v: any) => void; reject: (e: Error) => void }>();

  constructor(url: string) {
    this.ws = new WebSocket(url);
    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(String(event.data));
      if (typeof msg.id === 'number' && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id)!;
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
  }

  ready(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.ws.addEventListener('open', () => resolve());
      this.ws.addEventListener('error', () => reject(new Error('CDP socket failed')));
    });
  }

  send(method: string, params: Record<string, unknown> = {}): Promise<any> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  close(): void {
    this.ws.close();
  }
}

async function captureScene(
  cdp: Cdp,
  base: string,
  scene: string,
  outFile: string,
): Promise<number> {
  const url = `${base}?scene=${scene}&seed=${seed}&freeze=1`;
  await cdp.send('Page.navigate', { url });
  await sleep(SCENE_SETTLE_MS);
  const boot = await cdp.send('Runtime.evaluate', {
    expression: '!!(window.__emberwild && window.__emberwild.state)',
    returnByValue: true,
  });
  if (!boot?.result?.value) throw new Error(`game did not boot for scene ${scene}`);
  let quality = 82;
  for (;;) {
    const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality });
    const bytes = Buffer.from(shot.data, 'base64');
    if (bytes.length <= 262144 || quality <= 30) {
      writeFileSync(outFile, bytes);
      return bytes.length;
    }
    quality -= 14;
  }
}

async function main(): Promise<void> {
  // The game is loaded straight from disk, so no server is needed: the
  // staged scene is picked with ?scene=, the seed is fixed for
  // reproducible screenshots, and ?freeze=1 stops the loop after the
  // first frame.
  const base = pathToFileURL(join(repoRoot, 'game', 'index.html')).href;
  const debugPort = 9333;
  const profileDir = join(repoRoot, '.chrome-profile');
  mkdirSync(profileDir, { recursive: true });
  const chrome = launchChrome(debugPort, profileDir);
  try {
    const targets = await listTargets(debugPort);
    const page = targets.find((t) => t.type === 'page');
    if (!page) throw new Error('no page target in Chromium');
    const cdp = new Cdp(page.webSocketDebuggerUrl);
    await cdp.ready();
    await cdp.send('Page.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 960,
      height: 760,
      deviceScaleFactor: 1,
      mobile: false,
    });
    mkdirSync(join(repoRoot, 'screenshots'), { recursive: true });
    for (const { scene, file } of SCENES) {
      const outFile = join(repoRoot, 'screenshots', file);
      const bytes = await captureScene(cdp, base, scene, outFile);
      console.log(`shot ${scene}: ${file} (${bytes} bytes)`);
    }
    cdp.close();
  } finally {
    chrome.kill('SIGKILL');
  }

  // Assemble the scored output: game + screenshots + dossier.
  mkdirSync(outDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
  const dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  const files = readdirSync(join(outDir, 'screenshots'));
  console.log(`dossier written (${dossier.length} bytes), ${files.length} screenshots`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
