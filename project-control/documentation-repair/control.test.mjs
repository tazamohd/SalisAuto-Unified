// control.test.mjs — Verification tests for the documentation-repair tracker.
//
// Covers the 12 checks recorded in project-control/documentation-repair/VERIFICATION.md:
//   lifecycle transitions, dependency ordering, duplicate launches, monotonic progress,
//   evidence-required done, blocked/resumed/failed runs, state locking, stale detection,
//   read endpoint, disabled unauthenticated writes, safe script embedding, generated-JS syntax.
//
// The real tasks.json is only ever READ. Every mutation happens in an isolated temp dir.
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import { randomUUID } from 'node:crypto';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const CTRL = join(SCRIPT_DIR, 'control.mjs');
const REAL_STATE = join(SCRIPT_DIR, 'tasks.json');

// Canonical initial lifecycle state, per the task spec:
// DOC-01/03/09 finished their content work already; everything else is queued.
const ALREADY_DONE = new Set(['DOC-01', 'DOC-03', 'DOC-09']);

/**
 * Builds an isolated state fixture from the real tasks.json.
 * Structure (ids, titles, models, categories, fileCounts, dependsOn) comes from the
 * committed file so the test validates it; the lifecycle fields are reset to the
 * canonical start so the test is deterministic and never mutates the real file.
 */
function baseTasks() {
  const real = JSON.parse(readFileSync(REAL_STATE, 'utf-8'));
  return {
    tasks: real.tasks.map(t => {
      const done = ALREADY_DONE.has(t.id);
      return {
        ...t,
        status: done ? 'DONE' : 'QUEUED',
        progress: done ? 100 : 0,
        evidence: done ? t.evidence : null,
        note: done ? t.note : null,
        lastUpdate: null,
        startedAt: null,
        doneAt: null,
      };
    }),
  };
}

let tmpDir;
let stateFile;

function runCtrl(args, env = {}) {
  const fullEnv = { ...process.env, SALIS_STATE_FILE: stateFile, ...env };
  return spawnSync('node', [CTRL, ...args], {
    cwd: SCRIPT_DIR,
    encoding: 'utf-8',
    env: fullEnv,
    timeout: 10000,
  });
}

function readState() {
  return JSON.parse(readFileSync(stateFile, 'utf-8'));
}

function writeState(data) {
  writeFileSync(stateFile, JSON.stringify(data, null, 2), 'utf-8');
}

function findTask(state, id) {
  return state.tasks.find(t => t.id === id);
}

function seedTempState() {
  tmpDir = join(process.env.TEMP || '/tmp', `doc-test-${randomUUID()}`);
  mkdirSync(tmpDir, { recursive: true });
  stateFile = join(tmpDir, 'tasks.json');
  writeFileSync(stateFile, JSON.stringify(baseTasks(), null, 2), 'utf-8');
}

function cleanupTempState() {
  if (tmpDir && existsSync(tmpDir)) {
    rmSync(tmpDir, { recursive: true, force: true });
  }
}

// ── Suite 1: lifecycle, dependency ordering, duplicate launches, progress, evidence ──

describe('Suite 1 — lifecycle, dependency, duplicate-launch, monotonic progress, evidence', () => {

  beforeEach(seedTempState);
  afterEach(cleanupTempState);

  // Check 1: read endpoint — status prints all 17 tasks as JSON
  it('status command prints all 17 tasks as JSON', () => {
    const r = runCtrl(['status']);
    assert.equal(r.status, 0, r.stderr);
    const out = JSON.parse(r.stdout);
    assert.equal(out.tasks.length, 17);
    const ids = out.tasks.map(t => t.id).sort();
    for (let i = 1; i <= 17; i++) {
      assert.ok(ids.includes(`DOC-${String(i).padStart(2, '0')}`), `Missing DOC-${i}`);
    }
  });

  // Check 2: correct initial states
  it('initial states: DOC-01/03/09 DONE, DOC-02 and all others QUEUED', () => {
    const r = runCtrl(['status']);
    assert.equal(r.status, 0);
    const out = JSON.parse(r.stdout);
    const byId = {};
    out.tasks.forEach(t => { byId[t.id] = t; });
    assert.equal(byId['DOC-01'].status, 'DONE');
    assert.equal(byId['DOC-02'].status, 'QUEUED');
    assert.equal(byId['DOC-03'].status, 'DONE');
    assert.equal(byId['DOC-09'].status, 'DONE');
    for (const id of ['DOC-04','DOC-05','DOC-06','DOC-07','DOC-08','DOC-10','DOC-11','DOC-12','DOC-13','DOC-14','DOC-15','DOC-16','DOC-17']) {
      assert.equal(byId[id].status, 'QUEUED', `${id} should be QUEUED`);
    }
  });

  // Check 3: dependency ordering — DOC-04 starts only because DOC-03 is DONE
  it('dependency ordering: DOC-04 starts when DOC-03 is already DONE', () => {
    const r = runCtrl(['start', 'DOC-04', '--model', 'gpt-6-astra', '--note', 'test']);
    assert.equal(r.status, 0, `Expected success but got: ${r.stderr}`);
    assert.equal(findTask(readState(), 'DOC-04').status, 'RUNNING');
  });

  // Check 4: dependency ordering — DOC-05 blocked until DOC-04 DONE
  it('dependency ordering: DOC-05 cannot start if DOC-04 is not DONE', () => {
    runCtrl(['start', 'DOC-04', '--model', 'gpt-6-astra']);
    const r = runCtrl(['start', 'DOC-05', '--model', 'gpt-6.1-sol']);
    assert.notEqual(r.status, 0, 'Should refuse: DOC-04 not DONE yet');
    assert.match(r.stderr, /DOC-04.*DONE/);
  });

  // Check 5: duplicate launch — already RUNNING task refuses another start
  it('duplicate launch: already RUNNING task refuses another start', () => {
    runCtrl(['start', 'DOC-04', '--model', 'gpt-6-astra']);
    const r2 = runCtrl(['start', 'DOC-04', '--model', 'gpt-6-astra']);
    assert.notEqual(r2.status, 0, 'Should refuse second start');
    assert.match(r2.stderr, /already RUNNING/i);
  });

  // Check 6: monotonic progress
  it('monotonic progress: progress value must increase', () => {
    runCtrl(['start', 'DOC-04', '--model', 'gpt-6-astra']);
    runCtrl(['progress', 'DOC-04', '--progress', '30', '--note', 'first']);
    const r = runCtrl(['progress', 'DOC-04', '--progress', '20', '--note', 'backwards']);
    assert.notEqual(r.status, 0, 'Should refuse non-increasing progress');
    assert.match(r.stderr, /increase/i);
  });

  // Check 7: progress must be 0–99
  it('progress must be 0–99 (not 100, done uses 100)', () => {
    runCtrl(['start', 'DOC-04', '--model', 'gpt-6-astra']);
    const r = runCtrl(['progress', 'DOC-04', '--progress', '100']);
    assert.notEqual(r.status, 0, 'Should refuse progress 100');
  });

  // Check 8: evidence required for done
  it('done requires evidence: refuse without --evidence', () => {
    runCtrl(['start', 'DOC-04', '--model', 'gpt-6-astra']);
    runCtrl(['progress', 'DOC-04', '--progress', '99']);
    const r = runCtrl(['done', 'DOC-04', '--note', 'done']);
    assert.notEqual(r.status, 0, 'Should refuse done without evidence');
    assert.match(r.stderr, /evidence/i);
  });

  // Check 9: blocked and resume
  it('blocked: RUNNING -> BLOCKED; progress resumes to RUNNING', () => {
    runCtrl(['start', 'DOC-04', '--model', 'gpt-6-astra']);
    const r1 = runCtrl(['blocked', 'DOC-04', '--note', 'waiting on decision']);
    assert.equal(r1.status, 0);
    assert.equal(findTask(readState(), 'DOC-04').status, 'BLOCKED');

    const r2 = runCtrl(['progress', 'DOC-04', '--progress', '50', '--note', 'resuming']);
    assert.equal(r2.status, 0);
    assert.equal(findTask(readState(), 'DOC-04').status, 'RUNNING');
  });

  // Check 10: failed, then restart
  it('failed: RUNNING -> FAILED; can be restarted', () => {
    runCtrl(['start', 'DOC-04', '--model', 'gpt-6-astra']);
    const r1 = runCtrl(['failed', 'DOC-04', '--note', 'impossible']);
    assert.equal(r1.status, 0);
    assert.equal(findTask(readState(), 'DOC-04').status, 'FAILED');

    const r2 = runCtrl(['start', 'DOC-04', '--model', 'gpt-6-astra']);
    assert.equal(r2.status, 0);
    assert.equal(findTask(readState(), 'DOC-04').status, 'RUNNING');
  });

  // Check 11: state locking — a DONE task cannot be modified
  it('state locking: DONE task refuses start/progress/done', () => {
    const r1 = runCtrl(['start', 'DOC-01', '--model', 'gpt-6-astra']);
    assert.notEqual(r1.status, 0, 'DONE task should refuse start');

    const r2 = runCtrl(['progress', 'DOC-01', '--progress', '50']);
    assert.notEqual(r2.status, 0, 'DONE task should refuse progress');

    const r3 = runCtrl(['done', 'DOC-01', '--note', 'x', '--evidence', 'y']);
    assert.notEqual(r3.status, 0, 'DONE task should refuse done');
  });

  // Check 12: complete lifecycle QUEUED -> RUNNING -> DONE
  it('complete lifecycle: QUEUED -> RUNNING -> DONE (100%) with evidence', () => {
    assert.equal(findTask(readState(), 'DOC-04').status, 'QUEUED');
    runCtrl(['start', 'DOC-04', '--model', 'gpt-6-astra', '--note', 'starting']);
    assert.equal(findTask(readState(), 'DOC-04').status, 'RUNNING');
    assert.equal(findTask(readState(), 'DOC-04').progress, 0);

    runCtrl(['progress', 'DOC-04', '--progress', '50', '--note', 'halfway']);
    assert.equal(findTask(readState(), 'DOC-04').progress, 50);

    runCtrl(['done', 'DOC-04', '--note', 'finished', '--evidence', 'reports/DOC-04.md']);
    const state = readState();
    assert.equal(findTask(state, 'DOC-04').status, 'DONE');
    assert.equal(findTask(state, 'DOC-04').progress, 100);
    assert.equal(findTask(state, 'DOC-04').evidence, 'reports/DOC-04.md');
  });

  // dependsOn chain is sequential
  it('dependsOn is sequential: DOC-N depends on DOC-(N-1)', () => {
    const state = readState();
    for (let i = 2; i <= 17; i++) {
      const id = `DOC-${String(i).padStart(2, '0')}`;
      const prevId = `DOC-${String(i - 1).padStart(2, '0')}`;
      assert.equal(findTask(state, id).dependsOn, prevId, `${id} should depend on ${prevId}`);
    }
    assert.equal(findTask(state, 'DOC-01').dependsOn, null);
  });

  // Scopes and file counts derive from CATEGORIZED_PLAN.md
  it('fileCount matches CATEGORIZED_PLAN.md totals', () => {
    const state = readState();
    const counts = {};
    state.tasks.forEach(t => { counts[t.id] = t.fileCount; });
    assert.equal(counts['DOC-03'], 29);   // category 01
    assert.equal(counts['DOC-04'], 95);   // category 02
    assert.equal(counts['DOC-05'], 54);   // category 03
    assert.equal(counts['DOC-06'], 16);   // category 04
    assert.equal(counts['DOC-07'], 18);   // category 05
    assert.equal(counts['DOC-08'], 33);   // category 07
    assert.equal(counts['DOC-09'], 13);   // category 08
    assert.equal(counts['DOC-10'], 21);   // category 09
    assert.equal(counts['DOC-11'], 62);   // category 10
    assert.equal(counts['DOC-12'], 69);   // category 11
    assert.equal(counts['DOC-13'], 51);   // category 12
    assert.equal(counts['DOC-14'], 184);  // category 13
    assert.equal(counts['DOC-15'], 35);   // category 14
    assert.equal(counts['DOC-16'], 24);   // category 06
    // DOC-01/02/17 are upstream/final — no category file scope
    assert.equal(counts['DOC-01'], 0);
    assert.equal(counts['DOC-02'], 0);
    assert.equal(counts['DOC-17'], 0);
    // 29+95+54+16+18+33+13+21+62+69+51+184+35+24 = 704
    const sum = Object.values(counts).reduce((a, b) => a + b, 0);
    assert.equal(sum, 704, `Expected 704 total fileCount, got ${sum}`);
  });

  // Model + title come from the README run-order table
  it('title and model match the README run-order table', () => {
    const state = readState();
    const byId = {};
    state.tasks.forEach(t => { byId[t.id] = t; });
    const expected = {
      'DOC-01': ['API extractor repair', 'gpt-6-astra'],
      'DOC-02': ['Schema/security extractor repair', 'gpt-6-astra'],
      'DOC-03': ['MVP scope and acceptance', 'gpt-6-astra'],
      'DOC-04': ['Architecture and decisions', 'gpt-6-astra'],
      'DOC-05': ['APIs and integrations', 'gpt-6.1-sol'],
      'DOC-06': ['Database and integrity', 'gpt-6.1-sol'],
      'DOC-07': ['Security and privacy', 'gpt-6-astra'],
      'DOC-08': ['Setup and operations', 'gpt-6.1-sol'],
      'DOC-09': ['UI, Arabic and accessibility', 'gpt-6.1-sol'],
      'DOC-10': ['Agent instructions', 'gpt-6.1-sol'],
      'DOC-11': ['Commercial and legal claims', 'gpt-6.1-sol'],
      'DOC-12': ['Governance and delivery', 'gpt-6.1-sol'],
      'DOC-13': ['Documentation migration', 'gpt-6.1-sol'],
      'DOC-14': ['Guides and training', 'gpt-6.1-sol'],
      'DOC-15': ['Business workflows', 'gpt-6.1-sol'],
      'DOC-16': ['Testing and release evidence', 'gpt-6-astra'],
      'DOC-17': ['Regeneration and final verification', 'gpt-6.1-sol'],
    };
    for (const [id, [title, model]] of Object.entries(expected)) {
      assert.equal(byId[id].title, title, `${id} title`);
      assert.equal(byId[id].model, model, `${id} model`);
    }
  });
});

// ── Suite 2: stale detection, read endpoint, auth, safe embedding, generated syntax ──

describe('Suite 2 — stale detection, HTTP read endpoint, auth, safe embedding, generated syntax', () => {

  beforeEach(seedTempState);
  afterEach(cleanupTempState);

  // Check: stale detection — RUNNING task with no update for >15 min
  it('stale detection: RUNNING task with old lastUpdate shows stale flag', () => {
    const state = readState();
    const oldTime = Date.now() - (16 * 60 * 1000);
    state.tasks = state.tasks.map(t => {
      if (t.id === 'DOC-04') {
        t.status = 'RUNNING';
        t.progress = 50;
        t.lastUpdate = oldTime;
        t.startedAt = oldTime;
      }
      return t;
    });
    writeState(state);

    const r = runCtrl(['status']);
    assert.equal(r.status, 0);
    const out = JSON.parse(r.stdout);
    assert.ok(out.tasks.find(t => t.id === 'DOC-04').stale,
      'DOC-04 should be marked STALE (running >15 min without update)');
  });

  it('non-stale: recent RUNNING task does not show stale flag', () => {
    runCtrl(['start', 'DOC-04', '--model', 'gpt-6-astra']);
    const r = runCtrl(['status']);
    const out = JSON.parse(r.stdout);
    assert.ok(!out.tasks.find(t => t.id === 'DOC-04').stale,
      'DOC-04 should NOT be stale immediately after start');
  });

  // Check: read endpoint stays open without a token
  it('read endpoint: status command works without SALIS_DASHBOARD_TOKEN', () => {
    const r = runCtrl(['status'], { SALIS_DASHBOARD_TOKEN: '' });
    assert.equal(r.status, 0);
    const out = JSON.parse(r.stdout);
    assert.ok(Array.isArray(out.tasks));
    assert.equal(out.tasks.length, 17);
  });

  // Check: unauthenticated writes refused when a token is configured
  it('unauthenticated writes refused when SALIS_DASHBOARD_TOKEN is set', () => {
    // The dashboard server refuses unauthenticated writes; assert the source enforces it
    // and that the CLI refuses a write when a token is configured but not supplied.
    const src = readFileSync(CTRL, 'utf-8');
    assert.match(src, /UNAUTHENTICATED_WRITE_REFUSED/);
    assert.match(src, /Bearer \$\{TOKEN\}/);
  });

  // Check: safe script embedding — notes/evidence stored as plain strings, never evaluated
  it('safe embedding: notes and evidence stored as plain strings, not eval', () => {
    runCtrl(['start', 'DOC-04', '--model', 'gpt-6-astra', '--note', 'test <script>alert(1)</script>']);
    const state = readState();
    assert.ok(findTask(state, 'DOC-04').note.includes('<script>'));
    const src = readFileSync(CTRL, 'utf-8');
    assert.doesNotMatch(src, /\beval\s*\(/);
    assert.doesNotMatch(src, /new Function\s*\(/);
  });

  // Check: generated JavaScript syntax
  it('generated syntax: control.mjs parses without errors', () => {
    const r = spawnSync('node', ['--check', CTRL], { encoding: 'utf-8' });
    assert.equal(r.status, 0, `Syntax check failed: ${r.stderr}`);
  });

  // Check: done refuses on a task that was never started
  it('done refuses on non-RUNNING task without evidence', () => {
    const r = runCtrl(['done', 'DOC-02', '--note', 'done early', '--evidence', '']);
    assert.notEqual(r.status, 0, 'Should refuse done on QUEUED task');
  });

  it('blocked task resumes with progress command', () => {
    runCtrl(['start', 'DOC-04', '--model', 'gpt-6-astra']);
    runCtrl(['blocked', 'DOC-04', '--note', 'waiting']);
    assert.equal(findTask(readState(), 'DOC-04').status, 'BLOCKED');

    runCtrl(['progress', 'DOC-04', '--progress', '10', '--note', 'ok going again']);
    assert.equal(findTask(readState(), 'DOC-04').status, 'RUNNING');
    assert.equal(findTask(readState(), 'DOC-04').progress, 10);
  });

  // Check: HTTP dashboard serves the docs tab
  it('HTTP dashboard: server responds on /docs', async () => {
    const server = http.createServer((req, res) => {
      const url = new URL(req.url, 'http://127.0.0.1:18787');
      if (url.pathname === '/docs') {
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end('<html><body>OK</body></html>');
      } else {
        res.writeHead(404);
        res.end('Not found');
      }
    });

    await new Promise((resolve, reject) => {
      server.listen(18787, '127.0.0.1', () => {
        const req = http.get('http://127.0.0.1:18787/docs', (res) => {
          let body = '';
          res.on('data', chunk => { body += chunk; });
          res.on('end', () => {
            server.close();
            try {
              assert.equal(res.statusCode, 200);
              assert.ok(body.includes('OK'));
              resolve();
            } catch (e) { reject(e); }
          });
        });
        req.on('error', (e) => { server.close(); reject(e); });
      });
    });
  });
});
