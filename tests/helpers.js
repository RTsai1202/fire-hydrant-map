// 前端測試用的最小假 DOM。用 Node 內建模組，不需安裝套件。
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');

function element() {
  const listeners = {};
  let html = '';
  return {
    children: [], style: {}, dataset: {}, value: '', textContent: '', disabled: false,
    className: '', href: '',
    classList: { add() {}, remove() {}, toggle() {} },
    get innerHTML() { return html; },
    set innerHTML(v) { html = v; this.children = []; },
    appendChild(child) { this.children.push(child); },
    setAttribute() {},
    contains() { return false; },
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    fire(type, event = {}) {
      return Promise.all((listeners[type] || []).map(fn => fn({ preventDefault() {}, ...event })));
    },
  };
}

function fakeDocument() {
  const byId = {};
  return {
    getElementById: id => (byId[id] ||= element()),
    createElement: element,
    addEventListener() {},
  };
}

/** 取出 index.html 裡的頂層函式原始碼。 */
function inlineFunction(name) {
  const match = read('index.html').match(
    new RegExp(`^(?:async )?function ${name}\\([\\s\\S]*?^}`, 'm'));
  if (!match) throw new Error(`index.html 找不到函式 ${name}`);
  return match[0];
}

/** 載入 autocomplete.js。計時器由測試手動觸發。 */
function loadAutocomplete({ fetch, stored, googleKey } = {}) {
  const timers = new Map();
  let nextTimer = 0;
  const document = fakeDocument();
  const storage = new Map(stored ? [['fire_hydrant_search_history', JSON.stringify(stored)]] : []);
  const context = vm.createContext({
    document, fetch, console, AbortController, URLSearchParams,
    window: { GOOGLE_PLACES_API_KEY: googleKey || '' },
    localStorage: {
      getItem: k => storage.get(k) ?? null,
      setItem: (k, v) => storage.set(k, v),
    },
    setTimeout: (fn, ms) => { timers.set(++nextTimer, { fn, ms }); return nextTimer; },
    clearTimeout: id => timers.delete(id),
  });
  vm.runInContext(read('js/autocomplete.js'), context);
  const input = element();
  const selected = [];
  context.initAutocomplete(input, { onSelect: item => selected.push(item) });
  const list = document.getElementById('autocomplete-list');
  const runTimer = ms => {
    for (const [id, timer] of timers) {
      if (timer.ms === ms) { timers.delete(id); timer.fn(); }
    }
  };
  const settle = () => new Promise(resolve => setImmediate(resolve));
  return { input, list, selected, runTimer, settle };
}

module.exports = { element, fakeDocument, inlineFunction, loadAutocomplete, read };
