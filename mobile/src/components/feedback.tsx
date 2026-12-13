import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';
import {
  AccessibilityInfo,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { errorMessage } from '../lib/errors';
import type { OtpRequestResult } from '../lib/types';
import { radius, space, useTheme, type Palette } from '../theme';
import { Sheet } from './Sheet';
import { Body, Button, ErrorBanner, type TextInputHandle } from './ui';

type IconName = ComponentProps<typeof Ionicons>['name'];
type Tone = 'primary' | 'danger';

export type ToastKind = 'success' | 'error' | 'info';

export interface ConfirmOptions {
  title: string;
  message?: string;
  icon?: IconName;
  tone?: Tone;
  confirmLabel?: string;
  cancelLabel?: string;
  /**
   * Runs with the sheet still open (spinner on the button). A throw shows
   * the error in the sheet and keeps it open; success closes it.
   */
  onConfirm?: () => Promise<unknown>;
  /** Toast shown after `onConfirm` succeeds. */
  successToast?: string;
}

export interface ChoiceOption<K extends string> {
  key: K;
  label: string;
  icon?: IconName;
  tone?: Tone;
}

export interface OtpOptions<T> {
  title: string;
  message?: string;
  icon?: IconName;
  tone?: Tone;
  /** Show the title/message with a "Send code" button before sending. */
  confirmFirst?: boolean;
  sendLabel?: string;
  confirmLabel?: string;
  /** Where the code goes, e.g. "your email". */
  sentTo?: string;
  request: () => Promise<OtpRequestResult>;
  verify: (code: string, otpRequestId: string) => Promise<T>;
  successToast?: string;
}

interface Feedback {
  /** On-screen confirmation of an outcome: success, failure or information. */
  notify: (kind: ToastKind, title: string, message?: string) => void;
  success: (title: string, message?: string) => void;
  error: (title: string, err?: unknown) => void;
  info: (title: string, message?: string) => void;
  /** Pull-up confirmation; resolves true when confirmed (and `onConfirm` succeeded). */
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  /** Pull-up list of actions; resolves the chosen key, or null. */
  choose: <K extends string>(options: {
    title: string;
    message?: string;
    options: ChoiceOption<K>[];
  }) => Promise<K | null>;
  /** Pull-up one-time-code approval; resolves `verify`'s result, or null if cancelled. */
  otp: <T>(options: OtpOptions<T>) => Promise<T | null>;
}

type SheetRequestBody =
  | { kind: 'confirm'; options: ConfirmOptions; resolve: (ok: boolean) => void }
  | {
      kind: 'choose';
      options: { title: string; message?: string; options: ChoiceOption<string>[] };
      resolve: (key: string | null) => void;
    }
  | { kind: 'otp'; options: OtpOptions<unknown>; resolve: (value: unknown) => void };

type SheetRequest = SheetRequestBody & { id: number };

interface ToastState {
  id: number;
  kind: ToastKind;
  title: string;
  message?: string;
}

const FeedbackContext = createContext<Feedback | null>(null);

/**
 * App-wide feedback: toasts for outcomes, and the pull-up sheets every
 * mutating action confirms through. System alert dialogs are not used.
 */
export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const [request, setRequest] = useState<SheetRequest | null>(null);
  // Keeps the last sheet's content on screen while it slides away.
  const [shown, setShown] = useState<SheetRequest | null>(null);
  const toastId = useRef(0);
  const sheetId = useRef(0);
  const current = useRef<SheetRequest | null>(null);

  const notify = useCallback((kind: ToastKind, title: string, message?: string) => {
    toastId.current += 1;
    setToast({ id: toastId.current, kind, title, message });
    if (kind === 'success') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else if (kind === 'error') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } else {
      void Haptics.selectionAsync();
    }
    AccessibilityInfo.announceForAccessibility(message ? `${title}. ${message}` : title);
  }, []);

  const open = useCallback((body: SheetRequestBody) => {
    sheetId.current += 1;
    const next = { ...body, id: sheetId.current } as SheetRequest;
    // A new sheet replaces one still open; the old one counts as cancelled.
    const previous = current.current;
    if (previous) {
      if (previous.kind === 'confirm') previous.resolve(false);
      else previous.resolve(null);
    }
    current.current = next;
    setRequest(next);
    setShown(next);
  }, []);

  const finish = useCallback((value: unknown) => {
    const active = current.current;
    if (!active) return;
    current.current = null;
    setRequest(null);
    (active.resolve as (v: unknown) => void)(value);
  }, []);

  // Rebuilt on each provider render (toast or sheet changes), which only
  // happens around user actions; notify and open themselves are stable.
  const value: Feedback = {
    notify,
    success: (title, message) => notify('success', title, message),
    error: (title, err) =>
      notify(
        'error',
        title,
        err === undefined ? undefined : typeof err === 'string' ? err : errorMessage(err),
      ),
    info: (title, message) => notify('info', title, message),
    confirm: (options) =>
      new Promise<boolean>((resolve) => open({ kind: 'confirm', options, resolve })),
    choose: <K extends string>(options: {
      title: string;
      message?: string;
      options: ChoiceOption<K>[];
    }) =>
      new Promise<K | null>((resolve) =>
        open({
          kind: 'choose',
          options,
          resolve: resolve as (key: string | null) => void,
        }),
      ),
    otp: <T,>(options: OtpOptions<T>) =>
      new Promise<T | null>((resolve) =>
        open({
          kind: 'otp',
          options: options as OtpOptions<unknown>,
          resolve: resolve as (value: unknown) => void,
        }),
      ),
  };

  const cancel = () => finish(shown?.kind === 'confirm' ? false : null);
  const [busy, setBusy] = useState(false);

  return (
    <FeedbackContext.Provider value={value}>
      <View style={{ flex: 1 }}>
        {children}
        <Sheet visible={!!request} onClose={cancel} dismissable={!busy}>
          {shown?.kind === 'confirm' ? (
            <ConfirmContent
              key={shown.id}
              options={shown.options}
              onBusy={setBusy}
              onDone={(ok) => {
                finish(ok);
                if (ok && shown.options.successToast) notify('success', shown.options.successToast);
              }}
            />
          ) : null}
          {shown?.kind === 'choose' ? (
            <ChooseContent
              title={shown.options.title}
              message={shown.options.message}
              options={shown.options.options}
              onPick={(key) => finish(key)}
            />
          ) : null}
          {shown?.kind === 'otp' ? (
            <OtpContent
              key={shown.id}
              options={shown.options}
              onBusy={setBusy}
              onCancel={cancel}
              onDone={(result) => {
                finish(result);
                if (shown.options.successToast) notify('success', shown.options.successToast);
              }}
            />
          ) : null}
        </Sheet>
        <Toast toast={toast} onHide={() => setToast(null)} />
      </View>
    </FeedbackContext.Provider>
  );
}

export function useFeedback(): Feedback {
  const ctx = useContext(FeedbackContext);
  if (!ctx) throw new Error('useFeedback must be used inside FeedbackProvider');
  return ctx;
}

function toneColor(t: Palette, tone: Tone | undefined) {
  return tone === 'danger' ? t.danger : t.accent;
}

function SheetIcon({ icon, tone }: { icon: IconName; tone?: Tone }) {
  const t = useTheme();
  const color = toneColor(t, tone);
  return (
    <View
      style={[
        styles.sheetIcon,
        { backgroundColor: tone === 'danger' ? t.surfaceMuted : t.accentSoft },
      ]}
    >
      <Ionicons name={icon} size={28} color={color} />
    </View>
  );
}

function SheetTitle({ children }: { children: ReactNode }) {
  const t = useTheme();
  return <Text style={[styles.sheetTitle, { color: t.ink }]}>{children}</Text>;
}

function ConfirmContent({
  options,
  onBusy,
  onDone,
}: {
  options: ConfirmOptions;
  onBusy: (busy: boolean) => void;
  onDone: (ok: boolean) => void;
}) {
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    if (!options.onConfirm) {
      onDone(true);
      return;
    }
    setError(null);
    setRunning(true);
    onBusy(true);
    try {
      await options.onConfirm();
      onDone(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setRunning(false);
      onBusy(false);
    }
  }

  return (
    <View style={styles.sheetBody}>
      <SheetIcon
        icon={options.icon ?? (options.tone === 'danger' ? 'warning' : 'help-circle')}
        tone={options.tone}
      />
      <SheetTitle>{options.title}</SheetTitle>
      {options.message ? (
        <Body muted style={{ textAlign: 'center' }}>
          {options.message}
        </Body>
      ) : null}
      <ErrorBanner message={error} />
      <View style={styles.actions}>
        <Button
          label={options.confirmLabel ?? 'Confirm'}
          variant={options.tone === 'danger' ? 'destructive' : 'primary'}
          loading={running}
          onPress={() => void confirm()}
        />
        <Button
          label={options.cancelLabel ?? 'Cancel'}
          variant="ghost"
          disabled={running}
          onPress={() => onDone(false)}
        />
      </View>
    </View>
  );
}

function ChooseContent({
  title,
  message,
  options,
  onPick,
}: {
  title: string;
  message?: string;
  options: ChoiceOption<string>[];
  onPick: (key: string | null) => void;
}) {
  const t = useTheme();
  return (
    <View style={{ gap: space.sm }}>
      <SheetTitle>{title}</SheetTitle>
      {message ? (
        <Body muted style={{ textAlign: 'center' }}>
          {message}
        </Body>
      ) : null}
      {options.map((option) => {
        const color = option.tone === 'danger' ? t.danger : t.ink;
        return (
          <Pressable
            key={option.key}
            accessibilityRole="button"
            onPress={() => onPick(option.key)}
            style={({ pressed }) => [
              styles.choice,
              { borderColor: t.line, backgroundColor: pressed ? t.surfaceMuted : t.surface },
            ]}
          >
            {option.icon ? <Ionicons name={option.icon} size={22} color={color} /> : null}
            <Text style={[styles.choiceLabel, { color }]}>{option.label}</Text>
          </Pressable>
        );
      })}
      <Button label="Cancel" variant="ghost" onPress={() => onPick(null)} />
    </View>
  );
}

const RESEND_AFTER_S = 30;

function formatClock(totalSeconds: number) {
  const s = Math.max(0, Math.round(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function OtpContent({
  options,
  onBusy,
  onCancel,
  onDone,
}: {
  options: OtpOptions<unknown>;
  onBusy: (busy: boolean) => void;
  onCancel: () => void;
  onDone: (result: unknown) => void;
}) {
  const t = useTheme();
  const [stage, setStage] = useState<'intro' | 'sending' | 'code'>(
    options.confirmFirst ? 'intro' : 'sending',
  );
  const [otp, setOtp] = useState<{ id: string; expiresAt: number; sentAt: number } | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const started = useRef(false);

  const send = useCallback(async () => {
    setError(null);
    setStage('sending');
    onBusy(true);
    try {
      const result = await options.request();
      const sentAt = Date.now();
      setOtp({
        id: result.otpRequestId,
        sentAt,
        expiresAt: sentAt + result.expiresInSeconds * 1000,
      });
      setCode('');
      setStage('code');
    } catch (err) {
      setError(errorMessage(err, 'We could not send a code.'));
      setStage(options.confirmFirst ? 'intro' : 'code');
    } finally {
      onBusy(false);
    }
  }, [onBusy, options]);

  useEffect(() => {
    if (started.current || options.confirmFirst) return;
    started.current = true;
    // Kick off the first send after mount, outside the render pass.
    const id = setTimeout(() => void send(), 0);
    return () => clearTimeout(id);
  }, [options.confirmFirst, send]);

  useEffect(() => {
    if (stage !== 'code') return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [stage]);

  const verify = useCallback(
    async (value: string) => {
      if (!otp || verifying) return;
      if (!/^\d{6}$/.test(value)) {
        setError('Enter the 6-digit code.');
        return;
      }
      setError(null);
      setVerifying(true);
      onBusy(true);
      try {
        const result = await options.verify(value, otp.id);
        onDone(result ?? true);
      } catch (err) {
        setError(errorMessage(err, 'That code did not work.'));
        setCode('');
      } finally {
        setVerifying(false);
        onBusy(false);
      }
    },
    [onBusy, onDone, options, otp, verifying],
  );

  const resendIn = otp ? RESEND_AFTER_S - (now - otp.sentAt) / 1000 : 0;
  const expiresIn = otp ? (otp.expiresAt - now) / 1000 : 0;

  return (
    <View style={styles.sheetBody}>
      <SheetIcon
        icon={options.icon ?? (stage === 'intro' ? 'shield-checkmark' : 'mail-unread')}
        tone={options.tone}
      />
      <SheetTitle>{options.title}</SheetTitle>
      {stage === 'intro' ? (
        <>
          {options.message ? (
            <Body muted style={{ textAlign: 'center' }}>
              {options.message}
            </Body>
          ) : null}
          <Body muted style={{ textAlign: 'center' }}>
            To approve this, we’ll send a 6-digit code to {options.sentTo ?? 'your email'}.
          </Body>
          <ErrorBanner message={error} />
          <View style={styles.actions}>
            <Button
              label={options.sendLabel ?? 'Send code'}
              variant={options.tone === 'danger' ? 'destructive' : 'primary'}
              onPress={() => void send()}
            />
            <Button label="Cancel" variant="ghost" onPress={onCancel} />
          </View>
        </>
      ) : (
        <>
          <Body muted style={{ textAlign: 'center' }}>
            {stage === 'sending'
              ? `Sending a code to ${options.sentTo ?? 'your email'}…`
              : `Enter the 6-digit code we sent to ${options.sentTo ?? 'your email'}.`}
          </Body>
          <CodeInput
            value={code}
            disabled={stage !== 'code' || verifying}
            onChange={(next) => {
              setCode(next);
              if (next.length === 6) void verify(next);
            }}
          />
          {otp ? (
            <Text style={{ color: expiresIn > 0 ? t.muted : t.danger, textAlign: 'center' }}>
              {expiresIn > 0
                ? `Code expires in ${formatClock(expiresIn)}`
                : 'This code has expired. Send a new one.'}
            </Text>
          ) : null}
          <ErrorBanner message={error} />
          <View style={styles.actions}>
            <Button
              label={options.confirmLabel ?? 'Approve'}
              variant={options.tone === 'danger' ? 'destructive' : 'primary'}
              loading={verifying || stage === 'sending'}
              disabled={code.length !== 6 || !otp}
              onPress={() => void verify(code)}
            />
            <Button
              label={
                resendIn > 0 ? `Send a new code in ${Math.ceil(resendIn)}s` : 'Send a new code'
              }
              variant="secondary"
              disabled={resendIn > 0 || verifying || stage === 'sending'}
              onPress={() => void send()}
            />
            <Button label="Cancel" variant="ghost" disabled={verifying} onPress={onCancel} />
          </View>
        </>
      )}
    </View>
  );
}

/** Six boxes over one hidden input, so paste and SMS/email autofill still work. */
export function CodeInput({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
}) {
  const t = useTheme();
  const [focused, setFocused] = useState(false);
  const input = useRef<TextInputHandle>(null);
  useEffect(() => {
    if (!disabled) {
      const id = setTimeout(() => input.current?.focus(), 250);
      return () => clearTimeout(id);
    }
  }, [disabled]);
  return (
    <View style={styles.codeRow}>
      {Array.from({ length: 6 }, (_, i) => {
        const active = focused && i === Math.min(value.length, 5);
        return (
          <View
            key={i}
            style={[
              styles.codeBox,
              {
                borderColor: active ? t.accent : value[i] ? t.ink : t.line,
                backgroundColor: t.surfaceMuted,
              },
            ]}
          >
            <Text style={[styles.codeDigit, { color: t.ink }]}>{value[i] ?? ''}</Text>
          </View>
        );
      })}
      <TextInput
        ref={input}
        value={value}
        editable={!disabled}
        onChangeText={(v) => onChange(v.replace(/\D/g, '').slice(0, 6))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={6}
        caretHidden
        accessibilityLabel="6-digit code"
        style={styles.codeInput}
      />
    </View>
  );
}

const TOAST_STYLE: Record<ToastKind, { icon: IconName; color: keyof Palette }> = {
  success: { icon: 'checkmark-circle', color: 'success' },
  error: { icon: 'close-circle', color: 'danger' },
  info: { icon: 'information-circle', color: 'accent' },
};

function Toast({ toast, onHide }: { toast: ToastState | null; onHide: () => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [y] = useState(() => new Animated.Value(-160));
  // The provider clears `toast` only after the slide-out, so it can be
  // rendered directly.
  const visible = toast;

  useEffect(() => {
    if (!toast) return;
    y.setValue(-160);
    Animated.spring(y, { toValue: 0, useNativeDriver: true, damping: 18, stiffness: 200 }).start();
    const id = setTimeout(
      () => {
        Animated.timing(y, { toValue: -160, duration: 200, useNativeDriver: true }).start(() =>
          onHide(),
        );
      },
      toast.kind === 'error' ? 5000 : 3200,
    );
    return () => clearTimeout(id);
  }, [toast, y, onHide]);

  if (!visible) return null;
  const style = TOAST_STYLE[visible.kind];
  const color = t[style.color];
  return (
    <Animated.View
      pointerEvents="box-none"
      style={[styles.toastWrap, { top: insets.top + space.sm, transform: [{ translateY: y }] }]}
    >
      <Pressable
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        onPress={() =>
          Animated.timing(y, { toValue: -160, duration: 160, useNativeDriver: true }).start(() =>
            onHide(),
          )
        }
        style={[styles.toast, { backgroundColor: t.surface, borderColor: color }]}
      >
        <Ionicons name={style.icon} size={26} color={color} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.toastTitle, { color: t.ink }]}>{visible.title}</Text>
          {visible.message ? (
            <Text style={{ color: t.muted, fontSize: 14 }}>{visible.message}</Text>
          ) : null}
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheetBody: { gap: space.md, alignItems: 'stretch' },
  sheetIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  sheetTitle: { fontSize: 21, fontWeight: '900', textAlign: 'center' },
  actions: { gap: space.sm, marginTop: space.xs },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space.md,
    minHeight: 54,
  },
  choiceLabel: { fontSize: 16, fontWeight: '800' },
  codeRow: { flexDirection: 'row', justifyContent: 'center', gap: space.sm },
  codeBox: {
    width: 46,
    height: 56,
    borderWidth: 2,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeDigit: { fontSize: 24, fontWeight: '900' },
  codeInput: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0.02,
    color: 'transparent',
  },
  toastWrap: { position: 'absolute', left: space.lg, right: space.lg, zIndex: 1000 },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderWidth: 1,
    borderLeftWidth: 5,
    borderRadius: radius.md,
    padding: space.md,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  toastTitle: { fontSize: 15, fontWeight: '800' },
});
