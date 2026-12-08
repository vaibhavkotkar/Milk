import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const DEBOUNCE_MS = 4000;
const SYNC_ON_START = process.argv.includes('--sync-on-start');

const IGNORED_SEGMENTS = new Set([
  '.git',
  'node_modules',
  'dist',
  '.env',
  '.env.local',
]);

function findGitExecutable() {
  // 1. Try git in PATH
  const pathCheck = spawnSync('git', ['--version'], { encoding: 'utf8' });
  if (pathCheck.status === 0) return 'git';

  // 2. Standard Git for Windows locations
  const standardCandidates = [
    'C:\\Program Files\\Git\\cmd\\git.exe',
    'C:\\Program Files (x86)\\Git\\cmd\\git.exe',
  ];
  for (const candidate of standardCandidates) {
    if (fs.existsSync(candidate)) return candidate;
  }

  // 3. GitHub Desktop bundled git.exe
  const localAppData = process.env.LOCALAPPDATA;
  if (localAppData) {
    const ghDesktopDir = path.join(localAppData, 'GitHubDesktop');
    if (fs.existsSync(ghDesktopDir)) {
      const appDirs = fs
        .readdirSync(ghDesktopDir)
        .filter((name) => name.startsWith('app-'))
        .sort()
        .reverse();
      for (const appDir of appDirs) {
        const bundledGit = path.join(
          ghDesktopDir,
          appDir,
          'resources',
          'app',
          'git',
          'cmd',
          'git.exe'
        );
        if (fs.existsSync(bundledGit)) return bundledGit;
      }
    }
  }

  throw new Error(
    'Git executable not found. Install Git for Windows or GitHub Desktop.'
  );
}

const GIT_BIN = findGitExecutable();

function runGit(args) {
  return execFileSync(GIT_BIN, args, {
    cwd: ROOT_DIR,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

function shouldIgnorePath(relPath) {
  if (!relPath) return true;
  const normalized = relPath.replace(/\\/g, '/');
  const parts = normalized.split('/');
  if (parts.some((p) => IGNORED_SEGMENTS.has(p))) return true;
  if (
    normalized.endsWith('.tmp') ||
    normalized.endsWith('.swp') ||
    normalized.endsWith('~') ||
    normalized.endsWith('.log')
  ) {
    return true;
  }
  return false;
}

function getTimestamp() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
    now.getDate()
  )} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

let timer = null;
let syncing = false;
let pendingResync = false;
const changedFiles = new Set();

function syncToGitHub(reason) {
  if (syncing) {
    pendingResync = true;
    return;
  }
  syncing = true;

  try {
    const status = runGit(['status', '--porcelain']);
    if (!status) {
      console.log(`[${getTimestamp()}] No git changes to commit.`);
      return;
    }

    const branch = runGit(['rev-parse', '--abbrev-ref', 'HEAD']) || 'main';
    console.log(
      `[${getTimestamp()}] Change detected (${reason}). Staging and committing...`
    );

    runGit(['add', '-A']);

    const stagedStatus = runGit(['status', '--porcelain']);
    if (!stagedStatus) {
      console.log(`[${getTimestamp()}] Nothing staged after git add.`);
      return;
    }

    const commitMsg = `Auto-update: ${getTimestamp()}`;
    runGit(['commit', '-m', commitMsg]);
    console.log(`[${getTimestamp()}] Committed: "${commitMsg}"`);

    try {
      runGit(['push', 'origin', branch]);
      console.log(`[${getTimestamp()}] Pushed to origin/${branch} successfully.`);
    } catch (pushErr) {
      console.warn(
        `[${getTimestamp()}] Direct push rejected, attempting pull --rebase...`
      );
      try {
        runGit(['pull', '--rebase', '--autostash', 'origin', branch]);
        runGit(['push', 'origin', branch]);
        console.log(
          `[${getTimestamp()}] Rebased and pushed to origin/${branch} successfully.`
        );
      } catch (rebaseErr) {
        try {
          runGit(['rebase', '--abort']);
        } catch {
          // ignore if no rebase in progress
        }
        console.error(
          `[${getTimestamp()}] Auto-push failed: ${
            rebaseErr.stderr || rebaseErr.message
          }`
        );
      }
    }
  } catch (err) {
    console.error(
      `[${getTimestamp()}] Sync error: ${err.stderr || err.message}`
    );
  } finally {
    changedFiles.clear();
    syncing = false;
    if (pendingResync) {
      pendingResync = false;
      scheduleSync('queued change');
    }
  }
}

function scheduleSync(filePath) {
  if (filePath) changedFiles.add(filePath);
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    const summary = Array.from(changedFiles).slice(0, 3).join(', ') || 'files';
    syncToGitHub(summary);
  }, DEBOUNCE_MS);
}

console.log(`[${getTimestamp()}] DairyFlow Auto-Push Watcher started`);
console.log(`  Watching: ${ROOT_DIR}`);
console.log(`  Git bin : ${GIT_BIN}`);
console.log(`  Debounce: ${DEBOUNCE_MS / 1000}s`);

if (SYNC_ON_START) {
  syncToGitHub('startup');
}

const watcher = fs.watch(
  ROOT_DIR,
  { recursive: true },
  (eventType, filename) => {
    if (!filename || shouldIgnorePath(filename)) return;
    console.log(`[${getTimestamp()}] Detected ${eventType}: ${filename}`);
    scheduleSync(filename);
  }
);

process.on('SIGINT', () => {
  watcher.close();
  process.exit(0);
});
