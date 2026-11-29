import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTypeScript } from './load-typescript.mjs';

const {
    buildLoginVerifyPayload,
    buildSignupResendPayload,
    buildSignupVerifyPayload,
    readLoginOtpChallenge,
    readSignupOtpChallenge,
} = await loadTypeScript('../src/lib/auth-contract.ts');

test('reads legacy, new, and combined login OTP challenges', () => {
    assert.deepEqual(
        readLoginOtpChallenge({ userId: 12, email: 'staff@example.com' }),
        { userId: 12, otpToken: undefined, email: 'staff@example.com' }
    );
    assert.deepEqual(
        readLoginOtpChallenge({ data: { otpToken: 'login-token', email: 'staff@example.com' } }),
        { userId: undefined, otpToken: 'login-token', email: 'staff@example.com' }
    );
    assert.deepEqual(
        readLoginOtpChallenge({ userId: '12', otpToken: 'login-token', email: 'staff@example.com' }),
        { userId: '12', otpToken: 'login-token', email: 'staff@example.com' }
    );
});

test('rejects login OTP responses without a usable identifier', () => {
    assert.equal(readLoginOtpChallenge({ email: 'staff@example.com' }), null);
    assert.equal(readLoginOtpChallenge({ userId: '', otpToken: '   ' }), null);
    assert.equal(readLoginOtpChallenge(null), null);
});

test('login verify sends legacy fields, new fields, or both without undefined keys', () => {
    assert.deepEqual(
        buildLoginVerifyPayload({ userId: 12, email: '' }, '012345'),
        { userId: 12, code: '012345' }
    );
    assert.deepEqual(
        buildLoginVerifyPayload({ otpToken: 'login-token', email: '' }, '012345'),
        { otpToken: 'login-token', code: '012345' }
    );
    assert.deepEqual(
        buildLoginVerifyPayload({ userId: 12, otpToken: 'login-token', email: '' }, '012345'),
        { userId: 12, otpToken: 'login-token', code: '012345' }
    );
    assert.equal(buildLoginVerifyPayload({ email: '' }, '012345'), null);
});

test('reads legacy, new, and combined signup OTP challenges', () => {
    assert.deepEqual(
        readSignupOtpChallenge({ signupId: 34, email: 'client@example.com' }),
        { signupId: 34, signupSecret: undefined, email: 'client@example.com' }
    );
    assert.deepEqual(
        readSignupOtpChallenge({ data: { signupSecret: 'signup-token', email: 'client@example.com' } }),
        { signupId: undefined, signupSecret: 'signup-token', email: 'client@example.com' }
    );
    assert.deepEqual(
        readSignupOtpChallenge({ signupId: '34', signupSecret: 'signup-token', email: 'client@example.com' }),
        { signupId: '34', signupSecret: 'signup-token', email: 'client@example.com' }
    );
});

test('signup verify and resend send every identifier supplied by the backend', () => {
    const challenge = { signupId: 34, signupSecret: 'signup-token', email: '' };

    assert.deepEqual(buildSignupVerifyPayload(challenge, '654321'), {
        signupId: 34,
        signupSecret: 'signup-token',
        code: '654321',
    });
    assert.deepEqual(buildSignupResendPayload(challenge), {
        signupId: 34,
        signupSecret: 'signup-token',
    });
    assert.deepEqual(buildSignupVerifyPayload({ signupId: 34, email: '' }, '654321'), {
        signupId: 34,
        code: '654321',
    });
    assert.deepEqual(buildSignupResendPayload({ signupSecret: 'signup-token', email: '' }), {
        signupSecret: 'signup-token',
    });
    assert.equal(buildSignupVerifyPayload({ email: '' }, '654321'), null);
    assert.equal(buildSignupResendPayload({ email: '' }), null);
});
