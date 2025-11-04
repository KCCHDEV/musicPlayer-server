import { createHmac, timingSafeEqual } from 'crypto';

const DEFAULT_TTL_SEC = 300;

export interface SigningPayload {
  trackId: string;
  filePath: string;
  ttlSeconds?: number;
}

export interface StreamToken {
  token: string;
  url: string;
  expiresAt: Date;
}

export interface VerifiedToken {
  ok: boolean;
  trackId?: string;
  filePath?: string;
  expired?: boolean;
}

export interface SigningService {
  issue(payload: SigningPayload): StreamToken;
  verify(token: string): VerifiedToken;
}

const createSignature = (secret: string, message: string): string => {
  return createHmac('sha256', secret).update(message).digest('hex');
};

export const createSigningService = (secret: string, baseUrl: string): SigningService => {
  const issue = (payload: SigningPayload): StreamToken => {
    const ttl = payload.ttlSeconds ?? DEFAULT_TTL_SEC;
    const expiresAt = new Date(Date.now() + ttl * 1000);
    const encodedPath = encodeURIComponent(payload.filePath);
    const message = `${payload.trackId}:${encodedPath}:${expiresAt.getTime()}`;

    const signature = createSignature(secret, message);
    const token = Buffer.from(
      JSON.stringify({
        trackId: payload.trackId,
        filePath: payload.filePath,
        exp: expiresAt.getTime(),
        sig: signature
      }),
      'utf8'
    ).toString('base64url');

    return {
      token,
      url: `${baseUrl}/v1/stream/${token}`,
      expiresAt
    };
  };

  const verify = (token: string): VerifiedToken => {
    try {
      const decoded = JSON.parse(Buffer.from(token, 'base64url').toString('utf8')) as {
        trackId: string;
        filePath: string;
        exp: number;
        sig: string;
      };

      const message = `${decoded.trackId}:${encodeURIComponent(decoded.filePath)}:${decoded.exp}`;
      const expected = createSignature(secret, message);
      const provided = decoded.sig;

      const matches =
        expected.length === provided.length &&
        timingSafeEqual(Buffer.from(expected, 'utf8'), Buffer.from(provided, 'utf8'));

      if (!matches) {
        return { ok: false };
      }

      const expired = Date.now() > decoded.exp;

      return {
        ok: !expired,
        trackId: decoded.trackId,
        filePath: decoded.filePath,
        expired
      };
    } catch (error) {
      return { ok: false };
    }
  };

  return { issue, verify };
};
