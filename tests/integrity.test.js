const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

test('從外部載入的程式與樣式都要核對內容', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const tags = html.match(/<(?:script|link)[^>]*(?:src|href)="https?:[^>]*>/g);
  assert.equal(tags.length, 5);
  for (const tag of tags) {
    assert.match(tag, /@\d+\.\d+\.\d+\//, `版本要固定：${tag}`);
    assert.match(tag, /integrity="sha384-[A-Za-z0-9+/]{64}"/, tag);
    assert.match(tag, /crossorigin="anonymous"/, tag);
  }
});
