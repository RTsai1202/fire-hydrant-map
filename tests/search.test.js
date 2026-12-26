const test = require('node:test');
const assert = require('node:assert');
const { loadAutocomplete } = require('./helpers');

const json = body => ({ ok: true, json: async () => body });

async function search(app, text) {
  app.input.value = text;
  await app.input.fire('input');
  app.runTimer(350);
  await app.settle();
}

test('搜尋逾時後不會一直停在「搜尋中…」', async () => {
  const fetch = (url, { signal }) => new Promise((resolve, reject) => {
    const abort = () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
    if (signal.aborted) abort(); else signal.addEventListener('abort', abort);
  });
  const app = loadAutocomplete({ fetch });
  await search(app, '測試路');
  assert.strictEqual(app.list.children[0].className, 'ac-loading');

  app.runTimer(8000);
  await app.settle();
  assert.strictEqual(app.list.children[0].className, 'ac-empty');
});

test('被下一次輸入取代的舊搜尋，不會蓋掉新搜尋的畫面', async () => {
  const fetch = (url, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort',
      () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
  });
  const app = loadAutocomplete({ fetch });
  await search(app, '測試路');
  await search(app, '測試路一');
  assert.strictEqual(app.list.children[0].className, 'ac-loading');
});

const suggestion = json({ suggestions: [{ placePrediction: {
  placeId: 'synthetic', text: { text: '測試場所' },
} }] });

for (const [name, details] of [
  ['查詢被拒', async () => ({ ok: false, status: 403 })],
  ['斷線', async () => { throw new Error('offline'); }],
  ['沒有座標', async () => json({})],
]) {
  test(`Google 地點詳情${name}時，不會把地圖帶到錯誤位置`, async () => {
    const fetch = async url => url.endsWith(':autocomplete') ? suggestion : details();
    const app = loadAutocomplete({ fetch, googleKey: 'synthetic' });
    await search(app, '測試場所');
    await app.list.children[0].fire('mousedown');
    await app.settle();
    assert.deepStrictEqual(app.selected, []);
    assert.strictEqual(app.list.children[0].className, 'ac-empty');
    assert.strictEqual(app.input.disabled, false);
  });
}

test('沒有座標的舊搜尋紀錄不再顯示，正常紀錄保留', async () => {
  const app = loadAutocomplete({ stored: [
    { text: '壞紀錄', lat: null, lng: null },
    { text: '好紀錄', lat: 24.1, lng: 120.7 },
  ] });
  await app.input.fire('focus');
  assert.strictEqual(app.list.children.length, 1);
  assert.match(app.list.children[0].innerHTML, /好紀錄/);
});
