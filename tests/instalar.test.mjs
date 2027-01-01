import test from 'node:test';
import assert from 'node:assert/strict';
import { equipo } from '../site/js/instalar.js';

test('reconoce el equipo para mostrar los pasos correctos', () => {
  assert.equal(equipo('Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 Version/26.0 Mobile/15E148 Safari/604.1'), 'iphone');
  assert.equal(equipo('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/26.0 Safari/605.1.15', 5), 'iphone');
  assert.equal(equipo('Mozilla/5.0 (Linux; Android 10; K) Chrome/143.0.0.0 Mobile Safari/537.36', 5), 'android');
  assert.equal(equipo('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/143.0.0.0 Safari/537.36'), 'computador');
  assert.equal(equipo('Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) Mobile/15E148 Instagram 400.0'), 'interno');
  assert.equal(equipo('Mozilla/5.0 (Linux; Android 14; SM-A155M; wv) Version/4.0 Chrome/143.0 Mobile Safari/537.36 [FBAN/EMA]'), 'interno');
});
