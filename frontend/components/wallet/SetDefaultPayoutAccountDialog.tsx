'use client';

import { type FormEvent, useState } from 'react';
import { ActionButton } from '@/components/ui/ActionButton';
import { Dialog, DialogClose, DialogContent } from '@/components/ui/Dialog';
import {
  normalizeErrorMessage,
  useRequestPayoutAccountDefaultOtpMutation,
  useSetDefaultPayoutAccountMutation,
} from '@/store/api';

const inputClass =
  'min-h-9 w-full rounded-lg border border-line bg-white px-3 py-1.5 text-sm text-ink dark:bg-surface-muted';
const secondaryButtonClass =
  'inline-flex min-h-9 items-center justify-center rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-bold text-ink transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60';
const primaryButtonClass =
  'inline-flex min-h-10 items-center justify-center rounded-lg bg-accent px-3.5 py-2.5 font-bold text-white transition-colors hover:bg-accent-dark disabled:cursor-not-allowed disabled:opacity-60';

/**
 * Making an account the default needs a confirmation code, bound to that
 * account (PayoutAccountsController.setDefault), the same two-step flow as
 * DeletePayoutAccountDialog and the mobile app.
 */
export function SetDefaultPayoutAccountDialog({
  account,
  onClose,
}: {
  account: { id: string; label: string };
  onClose: () => void;
}) {
  const [code, setCode] = useState('');
  const [otpRequestId, setOtpRequestId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [requestOtp, { isLoading: isRequestingOtp }] = useRequestPayoutAccountDefaultOtpMutation();
  const [setDefault, { isLoading: isSaving }] = useSetDefaultPayoutAccountMutation();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      if (!otpRequestId) {
        const result = await requestOtp(account.id).unwrap();
        setOtpRequestId(result.otpRequestId);
        return;
      }
      await setDefault({ id: account.id, otpRequestId, code }).unwrap();
      onClose();
    } catch (err) {
      setError(
        normalizeErrorMessage(
          err,
          otpRequestId ? 'Unable to verify this code.' : 'Unable to send a confirmation code.',
        ),
      );
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        title={otpRequestId ? 'Enter your code' : 'Make this your default?'}
        description={
          otpRequestId
            ? `We sent a 6-digit code to confirm making ${account.label} your default payout method.`
            : `We'll send you a confirmation code before ${account.label} becomes your default payout method.`
        }
      >
        <form className="grid gap-3" onSubmit={handleSubmit}>
          {otpRequestId && (
            <input
              autoFocus
              className={`${inputClass} text-center text-lg font-bold tracking-[0.3em]`}
              inputMode="numeric"
              maxLength={6}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              placeholder="000000"
              required
              value={code}
            />
          )}
          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-bold text-danger dark:bg-red-950">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <DialogClose className={secondaryButtonClass}>Cancel</DialogClose>
            {otpRequestId ? (
              <ActionButton
                className={primaryButtonClass}
                disabled={code.length !== 6}
                pending={isSaving}
                pendingLabel="Saving"
                type="submit"
              >
                Make default
              </ActionButton>
            ) : (
              <ActionButton
                className={primaryButtonClass}
                pending={isRequestingOtp}
                pendingLabel="Sending code"
                type="submit"
              >
                Send confirmation code
              </ActionButton>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
