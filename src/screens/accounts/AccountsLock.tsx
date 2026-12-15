import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState, TextInput, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";

import { errorMessage } from "@/api/client";
import { useNow } from "@/lib/hooks";
import { accountsRequest, downloadAccountsCsv, errorData, type AccountsCall, type AccountsCallOptions, type Params } from "@/screens/accounts/api";
import { PIN_PATTERN, RELOCK_OPTIONS, pinProblem, type LockStatus, type UnlockResult } from "@/screens/accounts/lib/shared";
import { getSavedUnlock, lockAllAccounts, setSavedUnlock, subscribeLockAll, subscribeSavedUnlock, type UnlockSession } from "@/screens/accounts/store";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Badge, Banner, Button, Card, ErrorState, Field, GradientCard, Icon, Input, LoadingView, Row, Screen, Select, Sheet, T, confirmAsync, toast } from "@/ui";

/** Mirrors the website's components/dashboard/accounts/AccountsLock.tsx: the PIN lock in front of every Accounts page. */

interface LockContextValue {
  enabled: boolean;
  canManage: boolean;
  lockNow: () => void;
  openPinSettings: () => void;
  /** Requests to the Accounts API with this screen's unlock token */
  call: AccountsCall;
  /** The cash book CSV export, with the unlock token */
  download: (path: string, params: Params, fileName: string) => Promise<void>;
}

const LockContext = createContext<LockContextValue | null>(null);

export function useAccountsLock(): LockContextValue {
  const ctx = useContext(LockContext);
  if (!ctx) throw new Error("useAccountsLock must be used inside <AccountsLockGate>");
  return ctx;
}

export function useAccountsCall(): AccountsCall {
  return useAccountsLock().call;
}

/** Shows the screen only when there is no PIN or this screen has been unlocked. */
export function AccountsLockGate({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<LockStatus | null>(null);
  const [statusError, setStatusError] = useState("");
  const [check, setCheck] = useState(0);
  const [session, setSessionState] = useState<UnlockSession | null>(null);
  // Read by every request, so a fresh token is used at once without rebuilding the callers
  const sessionRef = useRef<UnlockSession | null>(null);
  const [pinSheet, setPinSheet] = useState(false);

  const setSession = useCallback((next: UnlockSession | null) => {
    sessionRef.current = next;
    setSessionState(next);
  }, []);

  /** Drops this screen's unlock and the shared timed one (the PIN was turned off, or an unlock came back without a token) */
  const lock = useCallback(() => {
    setSavedUnlock(null);
    setSession(null);
  }, [setSession]);

  /**
   * Another Accounts screen (or this one) locked Accounts, or the shared timed unlock this screen used has ended. A
   * PIN is in force then, even if it was off when this screen opened and its first /lock check said so: the PIN
   * screen shows at once, not only after a request comes back 423 (never, with no connection). The server is asked
   * again for the rest: how long an unlock lasts, a lockout, or that the PIN was turned off meanwhile.
   */
  const lockHere = useCallback(() => {
    setSession(null);
    setStatus((s) => s && { ...s, enabled: true, unlocked: false });
    setCheck((n) => n + 1);
  }, [setSession]);

  /**
   * This screen's unlock ran out or was refused. Several Accounts screens can be open at once in the app, so the
   * shared timed unlock is only dropped when it is the one that failed: a stale screen must not lock the others.
   */
  const dropOwn = useCallback(() => {
    const own = sessionRef.current;
    if (own && getSavedUnlock()?.token === own.token) setSavedUnlock(null);
    setSession(null);
  }, [setSession]);

  // A 423 means a PIN is in force now, even if it was off when this screen opened: show the PIN screen
  // (or move to a newer timed unlock another Accounts screen got meanwhile)
  const onLocked = useCallback(() => {
    const failed = sessionRef.current?.token;
    dropOwn();
    const saved = getSavedUnlock();
    if (saved && saved.token !== failed) {
      setSession(saved);
      return;
    }
    setStatus((s) => s && { ...s, enabled: true, unlocked: false });
  }, [dropOwn, setSession]);

  const call = useCallback(
    <T,>(path: string, options?: AccountsCallOptions) => accountsRequest<T>(path, options ?? {}, sessionRef.current?.token ?? null, onLocked),
    [onLocked]
  ) as AccountsCall;

  const download = useCallback((path: string, params: Params, fileName: string) => downloadAccountsCsv(path, params, fileName, sessionRef.current?.token ?? null, onLocked), [onLocked]);

  // Ask the server whether this screen is unlocked, offering a timed unlock from another Accounts screen
  useEffect(() => {
    let alive = true;
    const saved = getSavedUnlock();
    accountsRequest<LockStatus>("/lock", {}, saved?.token ?? null)
      .then((res) => {
        if (!alive) return;
        if (!res.data) throw new Error("The server sent an answer the app could not read.");
        const s = res.data;
        setStatus(s);
        setStatusError("");
        if (s.enabled && s.unlocked && saved) setSession(saved);
        else if (saved) setSavedUnlock(null);
      })
      .catch((e: unknown) => {
        if (alive) setStatusError(errorMessage(e));
      });
    return () => {
      alive = false;
    };
  }, [check, setSession]);

  // A timed unlock made on another Accounts screen opens this one too (also while it shows the PIN screen, as the
  // website's next page reads the saved unlock); the end of a shared timed unlock applies here too
  useEffect(
    () =>
      subscribeSavedUnlock(() => {
        const current = sessionRef.current;
        const saved = getSavedUnlock();
        if (saved) {
          if (current && (!current.timed || saved.token === current.token)) return;
          setSession(saved);
          // A timed unlock exists only while a PIN is on. A screen opened before the PIN was turned on must know
          // that now, or it would show its figures again without a PIN once this unlock ends.
          setStatus((s) => s && { ...s, enabled: true, unlocked: true });
          return;
        }
        if (current?.timed) lockHere();
      }),
    [setSession, lockHere]
  );

  // "Lock Accounts now" on any Accounts screen locks this one too, whether its unlock is timed or "every time"
  useEffect(() => subscribeLockAll(lockHere), [lockHere]);

  // Lock again once the unlock runs out (checked often, and on return to the app, since timers sleep in the background)
  useEffect(() => {
    if (!session) return undefined;
    const expired = () => {
      if (Date.parse(session.expiresAt) <= Date.now()) dropOwn();
    };
    expired();
    const timer = setInterval(expired, 15000);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") expired();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [session, dropOwn]);

  const applyResult = useCallback(
    (result: UnlockResult) => {
      if (!result.token || !result.expiresAt) {
        lock();
      } else {
        const next: UnlockSession = { token: result.token, expiresAt: result.expiresAt, timed: result.relockMinutes > 0 };
        setSession(next);
        setSavedUnlock(next.timed ? next : null);
      }
      setStatus((s) => s && { ...s, enabled: result.enabled, relockMinutes: result.relockMinutes, unlocked: true, lockedUntil: null });
    },
    [lock, setSession]
  );

  // "Lock Accounts now": every open Accounts screen locks (this one through its own listener above), as every page
  // of the browser tab does on the website
  const value = useMemo<LockContextValue>(
    () => ({ enabled: !!status?.enabled, canManage: !!status?.canManage, lockNow: lockAllAccounts, openPinSettings: () => setPinSheet(true), call, download }),
    [status?.enabled, status?.canManage, call, download]
  );

  let body: React.ReactNode;
  if (!status) {
    body = statusError ? (
      <Screen>
        <ErrorState
          title="Could not open Accounts"
          message={statusError}
          onRetry={() => {
            setStatusError("");
            setCheck((n) => n + 1);
          }}
        />
      </Screen>
    ) : (
      <Screen>
        <LoadingView label="Checking access…" />
      </Screen>
    );
  } else if (status.enabled && !session) {
    body = <LockScreen status={status} call={call} onUnlocked={applyResult} onForgot={() => setPinSheet(true)} />;
  } else {
    body = children;
  }

  return (
    <LockContext.Provider value={value}>
      {body}
      {pinSheet && status?.canManage ? (
        <PinSettingsSheet
          enabled={status.enabled}
          relockMinutes={status.relockMinutes}
          call={call}
          onClose={() => setPinSheet(false)}
          onSaved={(result, message) => {
            setPinSheet(false);
            // The server re-locks everyone on every PIN change (older unlocks stop working), so the other open
            // Accounts screens lock at once, including those opened while the PIN was off; a timed unlock from this
            // change then opens them again
            if (result.enabled) lockAllAccounts();
            applyResult(result);
            toast.success(message);
          }}
        />
      ) : null}
    </LockContext.Provider>
  );
}

type TextInputRef = React.ComponentRef<typeof TextInput>;

/** A digits-only, hidden PIN box */
function PinInput({ value, onChange, big, disabled, placeholder, label, inputRef, onSubmit }: { value: string; onChange: (pin: string) => void; big?: boolean; disabled?: boolean; placeholder?: string; label?: string; inputRef?: React.Ref<TextInputRef>; onSubmit?: () => void }) {
  const { c } = useTheme();
  const input = (
    <TextInput
      ref={inputRef}
      value={value}
      onChangeText={(text) => onChange(text.replace(/\D/g, "").slice(0, 8))}
      secureTextEntry
      keyboardType="number-pad"
      maxLength={8}
      autoComplete="off"
      editable={!disabled}
      placeholder={placeholder}
      placeholderTextColor={c.placeholder}
      onSubmitEditing={onSubmit}
      accessibilityLabel={label ?? "Accounts PIN"}
      style={{
        height: big ? 58 : 46,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: c.borderStrong,
        backgroundColor: disabled ? c.surfaceAlt : c.inputBg,
        color: c.text,
        textAlign: "center",
        fontSize: big ? 24 : 16,
        fontWeight: "700",
        letterSpacing: big ? 8 : 4,
        opacity: disabled ? 0.6 : 1,
      }}
    />
  );
  if (!label) return input;
  return (
    <Field label={label} style={{ flex: 1 }}>
      {input}
    </Field>
  );
}

function LockScreen({ status, call, onUnlocked, onForgot }: { status: LockStatus; call: AccountsCall; onUnlocked: (result: UnlockResult) => void; onForgot: () => void }) {
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [lockedUntil, setLockedUntil] = useState<string | null>(status.lockedUntil);
  const now = useNow(lockedUntil ? 1000 : 60000);
  const wait = lockedUntil ? Math.max(0, Date.parse(lockedUntil) - now.getTime()) : 0;
  const lockedOut = wait > 0;

  // The PIN box takes the keyboard whenever this screen is the one on show. Not merely on mount: "Lock Accounts now"
  // also locks the Accounts screens lower in the stack, which must not take the keyboard from the screen on top.
  const pinRef = useRef<TextInputRef>(null);
  useFocusEffect(
    useCallback(() => {
      pinRef.current?.focus();
    }, [])
  );

  const submit = async () => {
    if (!PIN_PATTERN.test(pin)) {
      setError("Enter the 4 to 8 digit PIN.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await call<UnlockResult>("/lock/unlock", { method: "POST", body: { pin }, keepSessionOn401: true });
      if (!res.data) throw new Error("The server sent an answer the app could not read.");
      onUnlocked(res.data);
    } catch (e) {
      setPin("");
      setError(errorMessage(e));
      const data = errorData(e);
      if (data?.lockedUntil) setLockedUntil(data.lockedUntil);
      setBusy(false);
    }
  };

  const minutes = Math.floor(wait / 60000);
  const seconds = String(Math.floor((wait % 60000) / 1000)).padStart(2, "0");

  return (
    <Screen contentStyle={{ flexGrow: 1, justifyContent: "center" }}>
      <Card style={{ gap: 14, alignItems: "stretch", paddingVertical: 26 }}>
        <View style={{ alignItems: "center", gap: 6 }}>
          <GradientCard gradient="blue" padding={0} style={{ width: 58, height: 58, alignItems: "center", justifyContent: "center" }}>
            <Icon name="lock" size={26} color="#ffffff" />
          </GradientCard>
          <T variant="h2" center style={{ marginTop: 8 }}>
            Accounts are locked
          </T>
          <T variant="small" color="muted" center>
            Enter the Accounts PIN to see cash, payments and reports.
          </T>
        </View>

        <PinInput big inputRef={pinRef} value={pin} onChange={setPin} disabled={lockedOut || busy} placeholder="••••" onSubmit={() => void submit()} />

        {lockedOut ? (
          <T variant="smallStrong" color="warning" center accessibilityRole="alert">
            Too many wrong tries. Try again in {minutes}:{seconds}.
          </T>
        ) : error ? (
          <T variant="smallStrong" color="danger" center accessibilityRole="alert">
            {error}
          </T>
        ) : null}

        <Button title="Unlock" icon="key" block loading={busy} disabled={lockedOut || pin.length < 4} onPress={() => void submit()} />

        <T variant="caption" color="faint" center>
          {status.relockMinutes === 0 ? "The PIN is asked every time an Accounts page is opened." : `Stays unlocked in this app for ${status.relockMinutes} minutes.`}
        </T>
        {status.canManage ? (
          <Button title="Forgot the PIN? Set a new one with your password" variant="ghost" size="sm" onPress={onForgot} style={{ alignSelf: "center" }} />
        ) : null}
      </Card>
    </Screen>
  );
}

/** Super admins: turn the PIN on, change it, choose when it is asked for, or turn it off. */
function PinSettingsSheet({ enabled, relockMinutes, call, onClose, onSaved }: { enabled: boolean; relockMinutes: number; call: AccountsCall; onClose: () => void; onSaved: (result: UnlockResult, message: string) => void }) {
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [relock, setRelock] = useState(relockMinutes);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"save" | "off" | null>(null);
  const [error, setError] = useState("");

  const run = async (kind: "save" | "off") => {
    if (kind === "save" && (!enabled || pin)) {
      const problem = pinProblem(pin);
      if (problem) return setError(problem);
      if (pin !== confirm) return setError("The two PINs don't match.");
    }
    if (!password) return setError("Enter your account password to confirm.");
    if (kind === "off") {
      const ok = await confirmAsync({ title: "Turn off the Accounts PIN?", message: "Anyone with Accounts access will see cash, payments and reports without a PIN.", confirmText: "Turn off", destructive: true });
      if (!ok) return;
    }
    setBusy(kind);
    setError("");
    try {
      const res =
        kind === "save"
          ? await call<UnlockResult>("/lock", { method: "PUT", body: { pin: pin || undefined, relockMinutes: relock, password }, keepSessionOn401: true })
          : await call<UnlockResult>("/lock", { method: "DELETE", body: { password }, keepSessionOn401: true });
      if (!res.data) throw new Error("The server sent an answer the app could not read.");
      onSaved(res.data, res.message || "Saved.");
    } catch (e) {
      setError(errorMessage(e));
      setBusy(null);
    }
  };

  return (
    <Sheet
      visible
      onClose={busy ? () => undefined : onClose}
      title={enabled ? "Accounts PIN" : "Turn on the Accounts PIN"}
      full
      footer={
        <>
          <Row>
            <Button title="Cancel" variant="secondary" style={{ flex: 1 }} block disabled={busy !== null} onPress={onClose} />
            <Button title={enabled ? "Save" : "Turn on PIN"} style={{ flex: 1 }} block loading={busy === "save"} disabled={busy !== null} onPress={() => void run("save")} />
          </Row>
          {enabled ? <Button title="Turn off PIN" icon="shield-off" variant="dangerSoft" block loading={busy === "off"} disabled={busy !== null} onPress={() => void run("off")} /> : null}
        </>
      }
    >
      <T variant="small" color="muted">
        Everyone, super admins included, must enter this PIN before any Accounts page shows. Only super admins can change it.
      </T>
      <Badge label={enabled ? "PIN is on" : "PIN is off"} tone={enabled ? "success" : "neutral"} icon={enabled ? "shield" : "shield-off"} />

      <Row align="flex-start" gap={10}>
        <PinInput label={enabled ? "New PIN" : "PIN"} value={pin} onChange={setPin} placeholder={enabled ? "Keep current" : "4–8 digits"} />
        <PinInput label="Type it again" value={confirm} onChange={setConfirm} disabled={enabled && !pin} />
      </Row>
      <T variant="caption" color="faint">
        {enabled ? "Leave empty to keep the current PIN. " : ""}Use 4 to 8 digits; avoid runs like 1234 or 0000.
      </T>

      <Select<number> label="Ask for the PIN" value={relock} options={RELOCK_OPTIONS.map((o) => ({ value: o.minutes as number, label: o.label }))} onChange={setRelock} />

      <Input label="Your account password" secure value={password} onChangeText={setPassword} autoCapitalize="none" autoComplete="current-password" hint="Confirms it's you. Saving locks Accounts for everyone else until they enter the PIN." />

      {error ? <Banner tone="danger" message={error} /> : null}
    </Sheet>
  );
}
