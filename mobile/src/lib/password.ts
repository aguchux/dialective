// Same rule as services/api/src/common/password-strength.util.ts -- checked
// here only to save a round-trip; the api remains the enforcing side.
export const PASSWORD_MIN_LENGTH = 12;

export function passwordProblem(value: string): string | null {
  if (
    value.length >= PASSWORD_MIN_LENGTH &&
    /[A-Z]/.test(value) &&
    /[a-z]/.test(value) &&
    /\d/.test(value)
  ) {
    return null;
  }
  return `At least ${PASSWORD_MIN_LENGTH} characters, with an uppercase letter, a lowercase letter and a number.`;
}
