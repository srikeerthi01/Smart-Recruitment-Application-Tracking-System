import test from 'node:test';
import assert from 'node:assert/strict';
import {canTransition} from '../src/domain/applicationTransitions.js';

test('allows the documented forward recruitment pipeline',()=>{
  assert.equal(canTransition('Applied','Screening'),true);
  assert.equal(canTransition('Screening','Interview'),true);
  assert.equal(canTransition('Interview','Selected'),true);
  assert.equal(canTransition('Selected','Offered'),true);
  assert.equal(canTransition('Offered','Hired'),true);
});
test('rejects skipped, backward and terminal-state transitions',()=>{
  assert.equal(canTransition('Applied','Interview'),false);
  assert.equal(canTransition('Offered','Screening'),false);
  assert.equal(canTransition('Hired','Offered'),false);
  assert.equal(canTransition('Rejected','Screening'),false);
});
test('allows documented rejection and offer-decline paths',()=>{
  assert.equal(canTransition('Screening','Rejected'),true);
  assert.equal(canTransition('Interview','Rejected'),true);
  assert.equal(canTransition('Selected','Rejected'),true);
  assert.equal(canTransition('Offered','Declined'),true);
});
