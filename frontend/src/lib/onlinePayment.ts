import type { CashfreeCheckoutSession } from './api';

type CashfreeResult = {
  error?: { message?: string };
  redirect?: boolean;
  paymentDetails?: { paymentMessage?: string };
};

type CashfreeFactory = (options: { mode: CashfreeCheckoutSession['mode'] }) => {
  checkout: (options: { paymentSessionId: string; redirectTarget: '_modal' }) =>
    Promise<CashfreeResult | undefined> | undefined;
};

declare global {
  interface Window {
    Cashfree?: CashfreeFactory;
  }
}

let cashfreeLoader: Promise<CashfreeFactory> | undefined;

export const loadCashfree = () => {
  if (window.Cashfree) return Promise.resolve(window.Cashfree);
  cashfreeLoader ??= new Promise<CashfreeFactory>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
    script.async = true;
    const finish = () => {
      window.clearTimeout(timeout);
      script.onload = null;
      script.onerror = null;
      if (window.Cashfree) {
        resolve(window.Cashfree);
      } else {
        script.remove();
        reject(new Error('Unable to load Cashfree checkout. Please try again.'));
      }
    };
    const timeout = window.setTimeout(finish, 12_000);
    script.onload = finish;
    script.onerror = finish;
    document.head.appendChild(script);
  }).catch((error) => {
    cashfreeLoader = undefined;
    throw error;
  });
  return cashfreeLoader;
};

export const launchCashfree = async (session: CashfreeCheckoutSession) => {
  const Cashfree = await loadCashfree();
  // Keep the hosted payment in a Cashfree modal so customers do not lose the
  // BrajMart checkout context while completing bank/UPI authentication.
  // A redirect can still return via the browser's back/forward cache without
  // completing the original SDK promise. Recheck that order on restoration.
  const listener = new AbortController();
  const restored = new Promise<undefined>((resolve) => {
    window.addEventListener('pageshow', (event) => {
      if (event.persisted) resolve(undefined);
    }, { signal: listener.signal });
  });
  let redirectTimer: number | undefined;
  try {
    const result = await Promise.race([restored, Cashfree({ mode: session.mode }).checkout({
      paymentSessionId: session.paymentSessionId,
      redirectTarget: '_modal',
    })]);
    if (result?.error) throw new Error(result.error.message || 'Unable to open Cashfree checkout.');
    // Give a submitted navigation time to commit. Never time out an open
    // payment dialog or interpret an SDK callback as proof of payment.
    if (result?.redirect && !result.paymentDetails) {
      await Promise.race([restored, new Promise<void>((resolve) => {
        redirectTimer = window.setTimeout(resolve, 8_000);
      })]);
    }
  } finally {
    window.clearTimeout(redirectTimer);
    listener.abort();
  }
};
