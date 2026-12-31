import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { getBusinessToday, isValidDateFormat, sanitizeCsvField } from '../src/utils/date.js';

test('Date utilities: validates YYYY-MM-DD date strings properly', () => {
  assert.equal(isValidDateFormat('2026-10-24'), true);
  assert.equal(isValidDateFormat('2026-02-28'), true);
  assert.equal(isValidDateFormat('invalid-date'), false);
  assert.equal(isValidDateFormat('10-24-2026'), false);
  assert.equal(isValidDateFormat(''), false);
});

test('CSV sanitization: escapes double quotes and prevents formula injection', () => {
  assert.equal(sanitizeCsvField('Engineering'), '"Engineering"');
  assert.equal(sanitizeCsvField('John "Jack" Doe'), '"John ""Jack"" Doe"');
  // Formula injection attempts with =, +, -, @
  assert.equal(sanitizeCsvField('=SUM(A1:A10)'), '"\'=SUM(A1:A10)"');
  assert.equal(sanitizeCsvField('+cmd|'), '"\'+cmd|"');
  assert.equal(sanitizeCsvField('@alert'), '"\'@alert"');
});

test('Authentication: hashes and verifies password correctly', async () => {
  const plainPassword = 'securePassword123';
  const salt = await bcrypt.genSalt(10);
  const hash = await bcrypt.hash(plainPassword, salt);

  const isMatch = await bcrypt.compare(plainPassword, hash);
  const isFail = await bcrypt.compare('wrongPassword', hash);

  assert.equal(isMatch, true);
  assert.equal(isFail, false);
});

test('JWT Tokens: signs and verifies user credentials and role', () => {
  const secret = 'test-secret-key-123456';
  const payload = { id: 'user_123', email: 'employee@test.com', role: 'employee' };
  const token = jwt.sign(payload, secret, { expiresIn: '1h' });

  const decoded = jwt.verify(token, secret);
  assert.equal(decoded.id, payload.id);
  assert.equal(decoded.email, payload.email);
  assert.equal(decoded.role, payload.role);
});

test('Attendance rules: business date is current and valid format', () => {
  const today = getBusinessToday();
  assert.equal(isValidDateFormat(today), true);
  assert.match(today, /^\d{4}-\d{2}-\d{2}$/);
});
