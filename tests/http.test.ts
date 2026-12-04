import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isSameOrigin } from '@/lib/server/http';

test('same-origin checks use the browser host when Next normalizes the internal URL', () => {
  const request = (origin: string, host: string = '127.0.0.1:3105') =>
    new Request('http://localhost:3105/api/goals', { headers: { origin, host } });
  assert.equal(isSameOrigin(request('http://127.0.0.1:3105')), true);
  assert.equal(isSameOrigin(request('https://foreign.example')), false);
  assert.equal(isSameOrigin(request('https://127.0.0.1:3105')), false);
  assert.equal(isSameOrigin(request('http://127.0.0.1:9999')), false);
  assert.equal(isSameOrigin(request('null')), false);
});

test('same-origin checks reject spoofed forwarding headers and missing origin signals', () => {
  assert.equal(
    isSameOrigin(
      new Request('https://goalbuddy.example/api/goals', {
        headers: {
          origin: 'https://foreign.example',
          host: 'goalbuddy.example',
          'x-forwarded-host': 'foreign.example',
        },
      }),
    ),
    false,
  );
  assert.equal(isSameOrigin(new Request('https://goalbuddy.example/api/goals')), false);
  assert.equal(
    isSameOrigin(
      new Request('https://goalbuddy.example/api/goals', {
        headers: { 'sec-fetch-site': 'cross-site' },
      }),
    ),
    false,
  );
  assert.equal(
    isSameOrigin(
      new Request('https://goalbuddy.example/api/goals', {
        headers: { 'sec-fetch-site': 'same-origin' },
      }),
    ),
    true,
  );
});
