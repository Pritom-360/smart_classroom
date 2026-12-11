import React, { createContext, useContext, useEffect, useState } from 'react';
import { account, databases, DB_ID, COLLECTIONS, ID, Query, profilePerms, APPWRITE_PROJECT } from '../lib/appwrite';

const ACCOUNT_KEY = 'srl-account';

function rememberAccount(user, profile) {
  try {
    localStorage.setItem(
      ACCOUNT_KEY,
      JSON.stringify({
        id: user.$id,
        name: profile?.fullName || user.name || user.email || 'Student',
        email: user.email || '',
        admin: Boolean(user.labels?.includes('admin') || profile?.role === 'admin'),
      })
    );
  } catch {
    /* private mode */
  }
}

function forgetAccount() {
  try {
    localStorage.removeItem(ACCOUNT_KEY);
  } catch {
    /* private mode */
  }
}

const AuthContext = createContext({
  session: null,
  user: null,
  profile: null,
  loading: true,
  signUp: async () => {},
  signIn: async () => {},
  signOut: async () => {},
  refreshProfile: async () => {},
});

async function ensureProfile(user, fullName) {
  const existing = await databases.listDocuments(DB_ID, COLLECTIONS.profiles, [
    Query.equal('userId', user.$id),
    Query.limit(1),
  ]);
  if (existing.documents[0]) return existing.documents[0];

  const name =
    fullName ||
    user.name ||
    (user.email ? user.email.split('@')[0] : 'Student');

  return databases.createDocument(
    DB_ID,
    COLLECTIONS.profiles,
    ID.unique(),
    {
      userId: user.$id,
      fullName: name,
      email: user.email || '',
      role: 'user',
      showAsContributor: true,
      avatarUrl: '',
    },
    profilePerms(user.$id)
  );
}

export const AuthProvider = ({ children }) => {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const stored = window.localStorage.getItem('cookieFallback') || '';
    if (!stored.includes(`a_session_${APPWRITE_PROJECT}`)) {
      setUser(null);
      setSession(null);
      setProfile(null);
      forgetAccount();
      setLoading(false);
      return;
    }
    try {
      const u = await account.get();
      setUser(u);
      setSession({ user: u });
      let p = null;
      try {
        p = await ensureProfile(u);
      } catch {
        p = null;
      }
      setProfile(p);
      rememberAccount(u, p);
    } catch (err) {
      const expired = err?.code === 401 || err?.type === 'user_unauthorized' || err?.type === 'general_unauthorized_scope';
      if (expired) {
        try {
          localStorage.removeItem('cookieFallback');
        } catch {
          /* private mode */
        }
        forgetAccount();
      }
      setUser(null);
      setSession(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const signUp = async (email, password, fullName) => {
    await account.create(ID.unique(), email, password, fullName);
    await account.createEmailPasswordSession(email, password);
    const u = await account.get();
    let p = null;
    try {
      p = await ensureProfile(u, fullName);
    } catch {
      p = null;
    }
    setUser(u);
    setSession({ user: u });
    setProfile(p);
    rememberAccount(u, p);
    return { session: { user: u }, user: u, profile: p };
  };

  const signIn = async (email, password) => {
    await account.createEmailPasswordSession(email, password);
    const u = await account.get();
    let p = null;
    try {
      p = await ensureProfile(u);
    } catch {
      p = null;
    }
    setUser(u);
    setSession({ user: u });
    setProfile(p);
    rememberAccount(u, p);
    return { user: u, profile: p };
  };

  const signOut = async () => {
    try {
      await account.deleteSession('current');
    } catch {
      /* ignore */
    }
    try {
      localStorage.removeItem('cookieFallback');
    } catch {
      /* private mode */
    }
    forgetAccount();
    setUser(null);
    setSession(null);
    setProfile(null);
  };

  const refreshProfile = async () => {
    if (!user) return null;
    const existing = await databases.listDocuments(DB_ID, COLLECTIONS.profiles, [
      Query.equal('userId', user.$id),
      Query.limit(1),
    ]);
    const p = existing.documents[0] || null;
    setProfile(p);
    return p;
  };

  return (
    <AuthContext.Provider
      value={{ session, user, profile, loading, signUp, signIn, signOut, refreshProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
