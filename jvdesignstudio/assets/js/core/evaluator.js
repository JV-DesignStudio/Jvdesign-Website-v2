/**
 * evaluator.js - runs learner code in a sandboxed iframe.
 *
 * Learner code never runs on this page. We create one hidden iframe with
 * sandbox="allow-scripts" (and deliberately no allow-same-origin), pointing at
 * /jvdesignstudio/sandbox/runner.html. The frame gets an opaque origin, so the
 * code cannot read this page, cookies or storage, and its CSP blocks network
 * access. Results come back over postMessage.
 *
 * There is no main-thread eval fallback: if the sandbox cannot start, the run
 * fails closed with a clear error.
 *
 * API: CodeEvaluator.run(userCode, testCases, timeoutMs?)
 *      -> Promise<{ logs: string[], results: Array<{ description, passed, error }> }>
 */

const RUNNER_PATH = '/jvdesignstudio/sandbox/runner.html';
const START_TIMEOUT = 5000;

let frameEl = null;
let framePromise = null;
let seq = 0;
const pending = {};

function createFrame() {
  return new Promise(function (resolve, reject) {
    if (typeof document === 'undefined') return reject(new Error('no document'));
    const el = document.createElement('iframe');
    el.setAttribute('sandbox', 'allow-scripts');
    el.setAttribute('title', 'Code sandbox');
    el.setAttribute('aria-hidden', 'true');
    el.tabIndex = -1;
    el.style.cssText = 'position:fixed;width:1px;height:1px;border:0;opacity:0;left:-9999px;top:0';
    el.src = RUNNER_PATH;
    let done = false;
    const timer = setTimeout(function () { if (!done) { done = true; window.removeEventListener('message', onReady); reject(new Error('sandbox did not start')); } }, START_TIMEOUT);
    function onReady(e) {
      if (e.source !== el.contentWindow) return;
      const m = e.data;
      if (!m || m.type !== 'jvds-runner-ready') return;
      done = true;
      clearTimeout(timer);
      window.removeEventListener('message', onReady);
      resolve(el);
    }
    window.addEventListener('message', onReady);
    frameEl = el;
    (document.body || document.documentElement).appendChild(el);
  });
}

function getFrame() {
  if (!framePromise) {
    framePromise = createFrame().catch(function (err) { framePromise = null; frameEl = null; throw err; });
  }
  return framePromise;
}

function onResult(e) {
  if (!frameEl || e.source !== frameEl.contentWindow) return;
  const m = e.data;
  if (!m || m.type !== 'jvds-run-result') return;
  const p = pending[m.id];
  if (!p) return;
  delete pending[m.id];
  clearTimeout(p.timer);
  p.resolve({ logs: m.logs || [], results: m.results || [] });
}

if (typeof window !== 'undefined') window.addEventListener('message', onResult);

function failAll(tests, message) {
  return tests.map(function (t) { return { description: t && t.description, passed: false, error: message }; });
}

export const CodeEvaluator = {
  run(userCode, testCases = [], timeoutMs = 2000) {
    const tests = Array.isArray(testCases) ? testCases : [];
    return getFrame().then(function (el) {
      return new Promise(function (resolve) {
        const id = ++seq;
        const timer = setTimeout(function () {
          delete pending[id];
          try { if (frameEl && frameEl.parentNode) frameEl.parentNode.removeChild(frameEl); } catch (e) {}
          frameEl = null;
          framePromise = null;
          resolve({ logs: ['[error] Execution timed out - possible infinite loop'], results: failAll(tests, 'Timed out') });
        }, timeoutMs || 2000);
        pending[id] = { resolve: resolve, timer: timer };
        try {
          el.contentWindow.postMessage({ type: 'jvds-run', id: id, userCode: String(userCode == null ? '' : userCode), testCases: tests }, '*');
        } catch (err) {
          clearTimeout(timer);
          delete pending[id];
          resolve({ logs: ['[error] Could not reach the code sandbox'], results: failAll(tests, 'sandbox unreachable') });
        }
      });
    }).catch(function (err) {
      return { logs: ['[error] Code sandbox unavailable: ' + (err && err.message)], results: failAll(tests, 'sandbox unavailable') };
    });
  },
};
