import * as jwt from 'jsonwebtoken';
import { Role } from '@dialectiva/db';
import { signKycHandoffToken } from '../kyc/self-hosted-kyc-handoff.util';
import { signWordValidationPresentmentToken } from '../word-validation/word-validation-presentment.util';
import { signAccessToken, verifyAccessToken } from './jwt.util';

describe('access token typ binding', () => {
  const secret = 'test-access-secret';
  let previous: string | undefined;

  beforeAll(() => {
    previous = process.env.JWT_ACCESS_SECRET;
    process.env.JWT_ACCESS_SECRET = secret;
  });
  afterAll(() => {
    process.env.JWT_ACCESS_SECRET = previous;
  });

  it('accepts a freshly issued access token', () => {
    const token = signAccessToken({ sub: 'u1', email: 'a@b.c', role: Role.TRAINER });
    expect(verifyAccessToken(token)).toMatchObject({ sub: 'u1', typ: 'access' });
  });

  it('still accepts an access token issued before typ existed', () => {
    const legacy = jwt.sign({ sub: 'u1', email: 'a@b.c', role: Role.TRAINER }, secret, {
      expiresIn: '15m',
    });
    expect(verifyAccessToken(legacy).sub).toBe('u1');
  });

  it('refuses a KYC handoff token as a bearer token', () => {
    const handoff = signKycHandoffToken({ sub: 'u1' } as never);
    expect(() => verifyAccessToken(handoff)).toThrow('Not an access token');
  });

  it('refuses a word-validation presentment token as a bearer token', () => {
    const presentment = signWordValidationPresentmentToken({
      sub: 'u1',
      recordingId: 'r1',
    } as never);
    expect(() => verifyAccessToken(presentment)).toThrow('Not an access token');
  });
});
