import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, signInWithGoogle, signOutFirebase } from '../firebaseAuth';
import { executeRecaptchaEnterprise } from '../firebaseAppCheck';
import { apiUrl } from '../utils/apiBase';

interface FirebaseAuthContextValue {
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  authError: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  clearAuthError: () => void;
}

const FirebaseAuthContext = createContext<FirebaseAuthContextValue | null>(null);

export const FirebaseAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(
      auth,
      (nextUser) => {
        setUser(nextUser);
        setAuthReady(true);
      },
      (err) => {
        setAuthError(err instanceof Error ? err.message : String(err));
        setAuthReady(true);
      }
    );
    return () => unsub();
  }, []);

  const signIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const loginToken = await executeRecaptchaEnterprise('LOGIN');
      if (loginToken) {
        try {
          const verifyRes = await fetch(apiUrl('/api/security/verify-recaptcha'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: loginToken, action: 'LOGIN' }),
          });
          if (verifyRes.status === 403) {
            setAuthError('Beveiligingscontrole (reCAPTCHA Enterprise) geweigerd. Vernieuw de pagina en probeer opnieuw.');
            return;
          }
        } catch {
          // Ignore unreachable backend on static hosting (e.g. autosolid.nl)
        }
      }
      await signInWithGoogle();
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';
      const msg = err instanceof Error ? err.message : String(err);
      if (code === 'auth/unauthorized-domain' || msg.includes('auth/unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'deze host';
        setAuthError(
          `Domein "${host}" moet nog worden toegevoegd bij Firebase Authentication → Settings → Authorized domains (project gen-lang-client-0233521277). Tip: het Google Formulier en de lokale peiling werken ook zonder inloggen.`
        );
      } else if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const signOut = async () => {
    setAuthError(null);
    try {
      await signOutFirebase();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <FirebaseAuthContext.Provider
      value={{
        user,
        authReady,
        signingIn,
        authError,
        signIn,
        signOut,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </FirebaseAuthContext.Provider>
  );
};

export function useFirebaseAuth(): FirebaseAuthContextValue {
  const ctx = useContext(FirebaseAuthContext);
  if (!ctx) {
    throw new Error('useFirebaseAuth must be used inside FirebaseAuthProvider');
  }
  return ctx;
}
