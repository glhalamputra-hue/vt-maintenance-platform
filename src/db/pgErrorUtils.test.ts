import test from 'node:test';
import assert from 'node:assert/strict';
import { isTransientPgConnectionError } from './pgErrorUtils';

test('detects idle Connection terminated unexpectedly error', () => {
  const err = new Error('Connection terminated unexpectedly');
  assert.equal(isTransientPgConnectionError(err), true);
});

test('detects transient PG SQLSTATE and Node socket error codes', () => {
  assert.equal(isTransientPgConnectionError({ code: '57P01', message: 'shutdown' }), true);
  assert.equal(isTransientPgConnectionError({ code: '57P03', message: 'starting up' }), true);
  assert.equal(isTransientPgConnectionError({ code: '08006', message: 'conn failure' }), true);
  assert.equal(isTransientPgConnectionError({ code: 'ECONNRESET', message: 'reset' }), true);
});

test('detects nested transient cause errors', () => {
  const wrapped = { message: 'query failed', cause: new Error('Connection terminated unexpectedly') };
  assert.equal(isTransientPgConnectionError(wrapped), true);
});

test('does not misclassify SQL syntax or constraint errors as transient', () => {
  assert.equal(isTransientPgConnectionError({ code: '23505', message: 'duplicate key value' }), false);
  assert.equal(isTransientPgConnectionError({ code: '42601', message: 'syntax error at or near' }), false);
  assert.equal(isTransientPgConnectionError(null), false);
});
