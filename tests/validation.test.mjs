import test from 'node:test';
import assert from 'node:assert/strict';
const validSolana = value => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(String(value).trim());
test('accepts a well-shaped Solana mint', () => assert.equal(validSolana('So11111111111111111111111111111111111111112'), true));
test('rejects short and invalid-base58 values', () => { assert.equal(validSolana('abc'), false); assert.equal(validSolana('0'.repeat(40)), false); });
test('trims surrounding whitespace', () => assert.equal(validSolana(' So11111111111111111111111111111111111111112 '), true));
