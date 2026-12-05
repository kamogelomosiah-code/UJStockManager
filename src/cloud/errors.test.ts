import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkCredentials, friendlyAuthError } from './errors.ts';

test('known sign-in problems get the plain messages from the spec', () => {
  assert.equal(friendlyAuthError({ code: 'auth/email-already-in-use' }), 'That email is already registered');
  assert.equal(friendlyAuthError({ code: 'auth/invalid-credential' }), 'Wrong email or password');
  assert.equal(friendlyAuthError({ code: 'auth/wrong-password' }), 'Wrong email or password');
  assert.equal(friendlyAuthError({ code: 'auth/weak-password' }), 'Password must be at least 8 characters');
  assert.equal(friendlyAuthError({ code: 'auth/invalid-action-code' }), 'This link has expired or was already used');
  assert.equal(friendlyAuthError(new Error('boom')), 'Something went wrong. Please try again');
  assert.equal(friendlyAuthError(null), 'Something went wrong. Please try again');
});

test('sign-up checks the password length before calling the server', () => {
  assert.equal(checkCredentials('a@b.co', 'short', true), 'Password must be at least 8 characters');
  assert.equal(checkCredentials('a@b.co', '12345678', true), null);
  assert.equal(checkCredentials('a@b.co', 'short', false), null);
  assert.equal(checkCredentials('nope', 'whatever1', false), 'Enter a valid email address');
  assert.equal(checkCredentials('a@b.co', '', false), 'Enter your password');
});
