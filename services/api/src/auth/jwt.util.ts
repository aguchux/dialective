import * as jwt from 'jsonwebtoken';
import { Role } from '@dialectiva/db';

export interface AccessTokenClaims {
  sub: string; // user id
  email: string;
  role: Role;
}

const ACCESS_TOKEN_TTL = (process.env.ACCESS_TOKEN_TTL ?? '15m') as jwt.SignOptions['expiresIn'];

function getSecret(): string {
  const secret = process.env.JWT_ACCESS_SECRET;
  if (!secret) {
    throw new Error('JWT_ACCESS_SECRET is not set');
  }
  return secret;
}

const ACCESS_TOKEN_TYP = 'access';

export function signAccessToken(claims: AccessTokenClaims): string {
  return jwt.sign({ ...claims, typ: ACCESS_TOKEN_TYP }, getSecret(), {
    algorithm: 'HS256',
    expiresIn: ACCESS_TOKEN_TTL,
  });
}

/**
 * Other short-lived tokens (KYC handoff, word-validation presentment) are
 * signed with this same secret and also carry a `sub`, each under its own
 * `typ`. Only an access token may authenticate a request, so anything with a
 * different `typ` is refused. Access tokens issued before `typ` was added
 * have none and stay valid until they expire (15 minutes).
 */
export function verifyAccessToken(token: string): AccessTokenClaims {
  const claims = jwt.verify(token, getSecret(), { algorithms: ['HS256'] }) as AccessTokenClaims & {
    typ?: unknown;
  };
  if (claims.typ !== undefined && claims.typ !== ACCESS_TOKEN_TYP) {
    throw new jwt.JsonWebTokenError('Not an access token');
  }
  return claims;
}
