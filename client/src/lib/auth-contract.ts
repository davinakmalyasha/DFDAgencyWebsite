export type AuthIdentifier = string | number;

export interface LoginOtpChallenge {
    userId?: AuthIdentifier;
    otpToken?: string;
    email: string;
}

export interface SignupOtpChallenge {
    signupId?: AuthIdentifier;
    signupSecret?: string;
    email: string;
}

export interface LoginOtpPayload {
    userId?: AuthIdentifier;
    otpToken?: string;
    code: string;
}

export interface SignupOtpPayload {
    signupId?: AuthIdentifier;
    signupSecret?: string;
    code: string;
}

export interface SignupResendPayload {
    signupId?: AuthIdentifier;
    signupSecret?: string;
}

type JsonObject = Record<string, unknown>;

function asObject(value: unknown): JsonObject | null {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
        ? value as JsonObject
        : null;
}

/** Accepts either the API envelope or its data object. */
function responseData(payload: unknown): JsonObject | null {
    const root = asObject(payload);
    if (!root) return null;
    return asObject(root.data) ?? root;
}

function identifier(value: unknown): AuthIdentifier | undefined {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && value.trim()) return value.trim();
    return undefined;
}

function secret(value: unknown): string | undefined {
    return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function email(value: unknown): string {
    return typeof value === 'string' ? value : '';
}

export function readLoginOtpChallenge(payload: unknown): LoginOtpChallenge | null {
    const data = responseData(payload);
    if (!data) return null;

    const userId = identifier(data.userId);
    const otpToken = secret(data.otpToken);
    if (userId === undefined && otpToken === undefined) return null;

    return { userId, otpToken, email: email(data.email) };
}

export function readSignupOtpChallenge(payload: unknown): SignupOtpChallenge | null {
    const data = responseData(payload);
    if (!data) return null;

    const signupId = identifier(data.signupId);
    const signupSecret = secret(data.signupSecret);
    if (signupId === undefined && signupSecret === undefined) return null;

    return { signupId, signupSecret, email: email(data.email) };
}

export function buildLoginVerifyPayload(
    challenge: LoginOtpChallenge | null | undefined,
    code: string
): LoginOtpPayload | null {
    if (!challenge || (challenge.userId === undefined && !challenge.otpToken)) return null;

    return {
        ...(challenge.userId !== undefined ? { userId: challenge.userId } : {}),
        ...(challenge.otpToken ? { otpToken: challenge.otpToken } : {}),
        code,
    };
}

export function buildSignupVerifyPayload(
    challenge: SignupOtpChallenge | null | undefined,
    code: string
): SignupOtpPayload | null {
    if (!challenge || (challenge.signupId === undefined && !challenge.signupSecret)) return null;

    return {
        ...(challenge.signupId !== undefined ? { signupId: challenge.signupId } : {}),
        ...(challenge.signupSecret ? { signupSecret: challenge.signupSecret } : {}),
        code,
    };
}

export function buildSignupResendPayload(
    challenge: SignupOtpChallenge | null | undefined
): SignupResendPayload | null {
    if (!challenge || (challenge.signupId === undefined && !challenge.signupSecret)) return null;

    return {
        ...(challenge.signupId !== undefined ? { signupId: challenge.signupId } : {}),
        ...(challenge.signupSecret ? { signupSecret: challenge.signupSecret } : {}),
    };
}
