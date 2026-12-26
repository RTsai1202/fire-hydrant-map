const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const { inlineFunction } = require('./helpers');

test('第一次定位前連按定位鈕，只會有一個追蹤在跑', () => {
  const active = new Set();
  let nextId = 0;
  const context = vm.createContext({
    navigator: { geolocation: {
      watchPosition: () => { active.add(++nextId); return nextId; },
      clearWatch: id => active.delete(id),
    } },
    showStatus() {},
  });
  vm.runInContext('let watchId = null; let userLatLng = null;\n'
    + inlineFunction('stopWatch') + '\n' + inlineFunction('locateMe'), context);

  vm.runInContext('locateMe(); locateMe(); locateMe();', context);
  assert.strictEqual(active.size, 1);

  vm.runInContext('stopWatch();', context);
  assert.strictEqual(active.size, 0, '切到背景後不可有殘留的 GPS 追蹤');
});
