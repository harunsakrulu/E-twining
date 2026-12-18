import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

// AI Studio projects use a named Firestore database; a normal Firebase project uses "(default)".
const firestoreDatabaseId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;
export const db =
  firestoreDatabaseId && firestoreDatabaseId !== '(default)'
    ? getFirestore(app, firestoreDatabaseId)
    : getFirestore(app);
export const auth = getAuth(app);

// Google Workspace OAuth scopes (Drive readonly + Calendar events).
// These are NOT requested at sign-in, so every teacher can log in with a plain Google account
// without an "unverified app" screen. They are requested only when someone connects Drive/Calendar.
export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/calendar.events',
];

const loginProvider = new GoogleAuthProvider();
loginProvider.setCustomParameters({ prompt: 'select_account' });

const workspaceProvider = new GoogleAuthProvider();
for (const scope of WORKSPACE_SCOPES) {
  workspaceProvider.addScope(scope);
}

// Strict in-memory Workspace OAuth access token cache (never stored in localStorage/sessionStorage)
let cachedAccessToken: string | null = null;

/**
 * Firebase keeps the sign-in between visits. onAuthSuccess gets the Workspace token if one was
 * connected in this tab, otherwise null (Drive/Calendar features then ask to connect).
 */
export const initAuth = (
  onAuthSuccess?: (user: User, token: string | null) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

/** Plain Google sign-in (profile + email only). */
export const googleSignIn = async (): Promise<{ user: User } | null> => {
  try {
    const result = await signInWithPopup(auth, loginProvider);
    return { user: result.user };
  } catch (error) {
    console.error('Google Sign-In error:', error);
    throw error;
  }
};

/** Asks the signed-in user for Drive + Calendar access and returns the OAuth access token. */
export const connectWorkspace = async (): Promise<string> => {
  const current = auth.currentUser;
  const result = current
    ? await reauthenticateWithPopup(current, workspaceProvider)
    : await signInWithPopup(auth, workspaceProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error('Google Drive / Takvim erişim izni alınamadı. Lütfen tekrar deneyin.');
  }
  cachedAccessToken = credential.accessToken;
  return cachedAccessToken;
};

/** Turns a Firebase Auth error into a short Turkish message for the sign-in screen. */
export function describeAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code || '';
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google giriş penceresi kapatıldı. Tekrar deneyin.';
    case 'auth/popup-blocked':
      return 'Tarayıcı giriş penceresini engelledi. Açılır pencerelere izin verip tekrar deneyin.';
    case 'auth/unauthorized-domain':
      return 'Bu site adresi Firebase’de izinli alan adı olarak eklenmemiş.';
    case 'auth/operation-not-supported-in-this-environment':
    case 'auth/web-storage-unsupported':
      return 'Bu tarayıcı girişi desteklemiyor. Bağlantıyı Chrome veya Safari’de açın.';
    case 'auth/network-request-failed':
      return 'İnternet bağlantısı kurulamadı. Tekrar deneyin.';
    default:
      return `Google girişi tamamlanamadı${code ? ` (${code})` : ''}. Bağlantıyı WhatsApp içinden değil, Chrome veya Safari’de açıp tekrar deneyin.`;
  }
}

export const getAccessToken = (): string | null => cachedAccessToken;

export const clearAccessToken = (): void => {
  cachedAccessToken = null;
};

export const logout = async (): Promise<void> => {
  cachedAccessToken = null;
  await auth.signOut();
};

// Startup Firestore connection check
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
