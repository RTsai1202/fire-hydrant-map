const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const { fakeDocument, inlineFunction, read } = require('./helpers');

const HOSTILE = '<img src=x onerror="alert(1)">';

function page(names) {
  const document = fakeDocument();
  const context = vm.createContext({
    document, map: { panTo() {} }, closeSearchPanel() {},
    clearNearbyHighlights() {}, typeToIcon() {},
  });
  const helpers = /^function escapeHtml\(/m.test(read('index.html'))
    ? inlineFunction('escapeHtml') : '';
  const skip = read('index.html').match(/^const SKIP_KEYS[\s\S]*?\);/m)[0];
  vm.runInContext([skip, 'let nearbyItems = []; let nearbyCount = 5; let allPoints = [];',
    helpers, ...names.map(inlineFunction)].join('\n'), context);
  return { context, document };
}

test('詳細資訊面板把資料欄位當文字顯示', () => {
  const { context, document } = page(['showInfo']);
  context.showInfo(
    { properties: { name: '測試', [HOSTILE]: HOSTILE, 備註: '管徑<100 & "舊"', 版本: 3 } },
    { lat: 24.1, lng: 120.7 });
  const html = document.getElementById('info-body').innerHTML;
  assert.ok(!html.includes('<img'));
  assert.ok(html.includes('管徑&lt;100 &amp; &quot;舊&quot;'));
  assert.ok(html.includes('<span class="val">3</span>'));
});

test('附近清單把消防栓名稱當文字顯示', () => {
  const { context, document } = page(['haversineDist', 'showNearby']);
  vm.runInContext(`allPoints = [{ type: 'above', marker: { setIcon() {} },
    latlng: { lat: 24.1, lng: 120.7 },
    feature: { properties: { name: ${JSON.stringify(HOSTILE)} } } }];
    showNearby(24.1, 120.7);`, context);
  const html = document.getElementById('nearby-list').innerHTML;
  assert.ok(!html.includes('<img src=x'));
  assert.ok(html.includes('&lt;img src=x'));
});
