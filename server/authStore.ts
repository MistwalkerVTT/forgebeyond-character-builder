import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface StoredAccount {
  uid: string;
  username: string;
  displayName: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

export interface PublicPlayerUser {
  uid: string;
  username: string;
  displayName: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const ACCOUNTS_FILE = path.join(DATA_DIR, 'accounts.json');

const FB_PROJECT = process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || 'gen-lang-client-0800395076';
const FB_DATABASE =
  process.env.FIREBASE_DATABASE_ID || 'ai-studio-mistwalker20-0d1b066f-0f5c-4269-bdde-98898ca59b88';
const FIRESTORE_BASE = FB_PROJECT
  ? `https://firestore.googleapis.com/v1/projects/${FB_PROJECT}/databases/${FB_DATABASE}/documents/characters`
  : '';

const TOKEN_SECRET =
  process.env.AUTH_TOKEN_SECRET ||
  process.env.DND_BEYOND_DM_COBALT_SESSION?.slice(0, 32) ||
  'forgebeyond-stable-signing-secret-v1';

function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
}

function userDocId(username: string): string {
  return `fb_user_${normalizeUsername(username).slice(0, 80)}`;
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 32).toString('hex');
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const actual = hashPassword(password, salt);
  return crypto.timingSafeEqual(Buffer.from(actual, 'hex'), Buffer.from(expectedHash, 'hex'));
}

export function createSessionToken(user: PublicPlayerUser): string {
  const payload = Buffer.from(
    JSON.stringify({
      uid: user.uid,
      username: user.username,
      displayName: user.displayName,
      exp: Date.now() + 30 * 24 * 60 * 60 * 1000 // 30 days
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token?: string | null): PublicPlayerUser | null {
  if (!token || !token.includes('.')) return null;
  try {
    const [payload, sig] = token.split('.');
    const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
    if (sig !== expected) return null;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data?.uid || !data?.username || (data.exp && Date.now() > data.exp)) return null;
    return {
      uid: data.uid,
      username: data.username,
      displayName: data.displayName || data.username
    };
  } catch {
    return null;
  }
}

function readLocalAccounts(): Record<string, StoredAccount> {
  try {
    if (!fs.existsSync(ACCOUNTS_FILE)) return {};
    return JSON.parse(fs.readFileSync(ACCOUNTS_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function writeLocalAccounts(accounts: Record<string, StoredAccount>) {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(ACCOUNTS_FILE, JSON.stringify(accounts, null, 2), 'utf8');
  } catch {}
}

async function getAccount(usernameRaw: string): Promise<StoredAccount | null> {
  const username = normalizeUsername(usernameRaw);
  if (!username) return null;

  const local = readLocalAccounts();
  if (local[username]) return local[username];

  if (FIRESTORE_BASE) {
    try {
      const res = await fetch(`${FIRESTORE_BASE}/${userDocId(username)}`);
      if (res.ok) {
        const doc: any = await res.json();
        if (doc?.fields?._app?.stringValue === 'forgebeyond_user' && doc?.fields?.accountJson?.stringValue) {
          const acc: StoredAccount = JSON.parse(doc.fields.accountJson.stringValue);
          local[username] = acc;
          writeLocalAccounts(local);
          return acc;
        }
      }
    } catch {}
  }
  return null;
}

async function saveAccount(acc: StoredAccount): Promise<void> {
  const local = readLocalAccounts();
  local[acc.username] = acc;
  writeLocalAccounts(local);

  if (FIRESTORE_BASE) {
    await fetch(`${FIRESTORE_BASE}/${userDocId(acc.username)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          _app: { stringValue: 'forgebeyond_user' },
          username: { stringValue: acc.username },
          accountJson: { stringValue: JSON.stringify(acc) }
        }
      })
    });
  }
}

export async function registerAccount(
  usernameRaw: string,
  password: string,
  displayNameRaw?: string
): Promise<{ user: PublicPlayerUser; token: string }> {
  const username = normalizeUsername(usernameRaw);
  if (username.length < 3) {
    throw new Error('Username must be at least 3 letters/numbers (a-z, 0-9, -, _).');
  }
  if (!password || password.length < 4) {
    throw new Error('Password must be at least 4 characters.');
  }

  const existing = await getAccount(username);
  if (existing) {
    throw new Error('That username is already taken. Try signing in instead.');
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const acc: StoredAccount = {
    uid: `acct_${username}`,
    username,
    displayName: (displayNameRaw || usernameRaw).trim() || username,
    salt,
    passwordHash: hashPassword(password, salt),
    createdAt: new Date().toISOString()
  };

  await saveAccount(acc);
  const user: PublicPlayerUser = { uid: acc.uid, username: acc.username, displayName: acc.displayName };
  return { user, token: createSessionToken(user) };
}

export async function loginAccount(
  usernameRaw: string,
  password: string
): Promise<{ user: PublicPlayerUser; token: string }> {
  const username = normalizeUsername(usernameRaw);
  const acc = await getAccount(username);
  if (!acc || !verifyPassword(password, acc.salt, acc.passwordHash)) {
    throw new Error('Invalid username or password.');
  }
  const user: PublicPlayerUser = { uid: acc.uid, username: acc.username, displayName: acc.displayName };
  return { user, token: createSessionToken(user) };
}
