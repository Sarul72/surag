import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAudio } from '../game/js/audio.js';

test('M5: unlock resumes an interrupted (iOS) audio context', () => {
  let resumes = 0;
  class FakeAC { constructor() { this.state = 'interrupted'; } resume() { resumes++; this.state = 'running'; return Promise.resolve(); } }
  const audio = createAudio(FakeAC);
  audio.unlock();
  assert.equal(resumes, 1);
});
