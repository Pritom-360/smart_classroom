import React, { createContext, useContext, useEffect, useState } from 'react';
import { account, databases, DB_ID, COLLECTIONS, ID, Query, profilePerms, APPWRITE_PROJECT } from '../lib/appwrite';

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
    try {
      const stored = window.localStorage.getItem('cookieFallback') || '';
      if (!stored.includes(`a_session_${APPWRITE_PROJECT}`)) {
        setUser(null);
        setSession(null);
        setProfile(null);
        return;
      }
      const u = await account.get();
      setUser(u);
      setSession({ user: u });
      const p = await ensureProfile(u);
      setProfile(p);
    } catch {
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
    const p = await ensureProfile(u, fullName);
    setUser(u);
    setSession({ user: u });
    setProfile(p);
    return { user: u, profile: p };
  };

  const signIn = async (email, password) => {
    await account.createEmailPasswordSession(email, password);
    const u = await account.get();
    const p = await ensureProfile(u);
    setUser(u);
    setSession({ user: u });
    setProfile(p);
    return { user: u, profile: p };
  };

  const signOut = async () => {
    try {
      await account.deleteSession('current');
    } catch {
      /* ignore */
    }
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
