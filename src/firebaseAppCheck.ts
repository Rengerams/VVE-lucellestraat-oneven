import {
  initializeAppCheck,
  getToken,
  ReCaptchaEnterpriseProvider,
  ReCaptchaV3Provider,
  type AppCheck,
} from 'firebase/app-check';
import firebaseConfig from '../firebase-applet-config.json';
import { app } from './firebaseAuth';

const envSiteKey = (import.meta.env?.VITE_RECAPTCHA_SITE_KEY || '').trim();
const explicitAppCheckEnabled =
  import.meta.env?.VITE_APP_CHECK_ENABLED === 'true' || envSiteKey.length > 0;

const siteKey = explicitAppCheckEnabled
  ? (envSiteKey || firebaseConfig.recaptchaSiteKey || '').trim()
  : '';

const providerMode = (import.meta.env?.VITE_APP_CHECK_PROVIDER || 'enterprise').trim().toLowerCase();

let appCheckInstance: AppCheck | null = null;
let enterpriseScriptPromise: Promise<boolean> | null = null;

interface GrecaptchaEnterpriseApi {
  ready: (cb: () => void) => void;
  execute: (key: string, options: { action: string }) => Promise<string>;
}

function getEnterpriseApi(): GrecaptchaEnterpriseApi | null {
  if (typeof window === 'undefined') return null;
  const g = (window as unknown as { grecaptcha?: { enterprise?: GrecaptchaEnterpriseApi } }).grecaptcha;
  return g?.enterprise ?? null;
}

function loadEnterpriseScript(): Promise<boolean> {
  if (typeof window === 'undefined' || !siteKey) return Promise.resolve(false);
  if (getEnterpriseApi()) return Promise.resolve(true);
  if (enterpriseScriptPromise) return enterpriseScriptPromise;

  enterpriseScriptPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-recaptcha-enterprise="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(getEnterpriseApi())), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = `https://www.google.com/recaptcha/enterprise.js?render=${encodeURIComponent(siteKey)}`;
    script.async = true;
    script.defer = true;
    script.dataset.recaptchaEnterprise = 'true';
    script.onload = () => resolve(Boolean(getEnterpriseApi()));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });

  return enterpriseScriptPromise;
}

function initClientAppCheck(): AppCheck | null {
  if (typeof window === 'undefined' || !explicitAppCheckEnabled || !siteKey) return null;
  if (import.meta.env?.VITE_USE_FIREBASE_EMULATOR === 'true') return null;

  if (import.meta.env?.DEV) {
    const debugFlag = (import.meta.env?.VITE_APP_CHECK_DEBUG_TOKEN || '').trim();
    if (debugFlag) {
      (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean | string }).FIREBASE_APPCHECK_DEBUG_TOKEN =
        debugFlag === 'true' ? true : debugFlag;
    }
  }

  try {
    const provider =
      providerMode === 'v3'
        ? new ReCaptchaV3Provider(siteKey)
        : new ReCaptchaEnterpriseProvider(siteKey);

    return initializeAppCheck(app, {
      provider,
      isTokenAutoRefreshEnabled: true,
    });
  } catch {
    // Already initialized during HMR or blocked by browser extension
    return null;
  }
}

appCheckInstance = initClientAppCheck();

export async function getAppCheckTokenHeader(): Promise<Record<string, string>> {
  if (!appCheckInstance) return {};
  try {
    const result = await getToken(appCheckInstance, false);
    if (!result.token) return {};
    return { 'X-Firebase-AppCheck': result.token };
  } catch {
    return {};
  }
}

export async function executeRecaptchaEnterprise(action: string): Promise<string | null> {
  if (typeof window === 'undefined' || !explicitAppCheckEnabled || !siteKey || providerMode === 'v3') {
    return null;
  }
  const loaded = await loadEnterpriseScript();
  const api = loaded ? getEnterpriseApi() : null;
  if (!api) return null;

  return new Promise<string | null>((resolve) => {
    const timeout = window.setTimeout(() => resolve(null), 5000);
    try {
      api.ready(async () => {
        try {
          const token = await api.execute(siteKey, { action });
          window.clearTimeout(timeout);
          resolve(token || null);
        } catch {
          window.clearTimeout(timeout);
          resolve(null);
        }
      });
    } catch {
      window.clearTimeout(timeout);
      resolve(null);
    }
  });
}
