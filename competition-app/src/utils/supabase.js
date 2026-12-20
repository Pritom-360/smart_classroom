/**
 * Compatibility layer: previous Supabase call sites now talk to Appwrite.
 * Prefer importing from ../lib/appwrite for new code.
 */
import {
  account,
  databases,
  storage,
  DB_ID,
  BUCKET_ID,
  ID,
  Query,
  publicPerms,
  userPerms,
  profilePerms,
} from '../lib/appwrite';
import { sendOtpEmail, verifyOtpEmail } from '../lib/mail';

const TABLE_MAP = {
  profiles: 'profiles',
  competitions: 'competitions',
  registrations: 'registrations',
  team_members: 'team_members',
};

const FIELD_MAP = {
  full_name: 'fullName',
  avatar_url: 'avatarUrl',
  user_id: 'userId',
  competition_id: 'competitionId',
  team_name: 'teamName',
  form_data: 'formData',
  submission_url: 'submissionUrl',
  certificate_issued: 'certificateIssued',
  certificate_name: 'certificateName',
  max_team_size: 'maxTeamSize',
  registration_deadline: 'registrationDeadline',
  submission_start: 'submissionStart',
  submission_end: 'submissionEnd',
  custom_fields: 'customFields',
  signature_url: 'signatureUrl',
  ranking_structure: 'rankingStructure',
  member_name: 'memberName',
  member_email: 'memberEmail',
  created_at: '$createdAt',
};

const JSON_FIELDS = new Set([
  'formData',
  'customFields',
  'sponsors',
  'rankingStructure',
]);

function toAppwriteField(key) {
  return FIELD_MAP[key] || key;
}

function mapInbound(row) {
  if (!row || typeof row !== 'object') return row;
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    if (k.startsWith('$')) continue;
    const key = toAppwriteField(k);
    if (JSON_FIELDS.has(key) && (Array.isArray(v) || (v && typeof v === 'object'))) {
      out[key] = JSON.stringify(v);
    } else if (v === null || v === undefined) {
      if (key === 'placement') out[key] = 0;
      else if (typeof v === 'boolean') out[key] = false;
      else out[key] = typeof v === 'number' ? 0 : '';
    } else {
      out[key] = v;
    }
  }
  return out;
}

function mapOutbound(doc) {
  if (!doc) return doc;
  const parseJson = (v, fallback) => {
    if (v == null || v === '') return fallback;
    if (typeof v !== 'string') return v;
    try {
      return JSON.parse(v);
    } catch {
      return fallback;
    }
  };

  return {
    id: doc.$id,
    ...doc,
    full_name: doc.fullName,
    avatar_url: doc.avatarUrl,
    user_id: doc.userId,
    competition_id: doc.competitionId,
    team_name: doc.teamName,
    form_data: parseJson(doc.formData, {}),
    submission_url: doc.submissionUrl,
    certificate_issued: doc.certificateIssued,
    certificate_name: doc.certificateName,
    max_team_size: doc.maxTeamSize,
    registration_deadline: doc.registrationDeadline,
    submission_start: doc.submissionStart,
    submission_end: doc.submissionEnd,
    custom_fields: parseJson(doc.customFields, []),
    sponsors: parseJson(doc.sponsors, []),
    signature_url: doc.signatureUrl,
    ranking_structure: parseJson(doc.rankingStructure, []),
    member_name: doc.memberName,
    member_email: doc.memberEmail,
    created_at: doc.$createdAt,
    // keep camelCase too
    fullName: doc.fullName,
    userId: doc.userId,
    competitionId: doc.competitionId,
  };
}

class QueryBuilder {
  constructor(table) {
    this.collection = TABLE_MAP[table] || table;
    this.filters = [];
    this._limit = 100;
    this._offset = 0;
    this._order = null;
    this._single = false;
    this._maybe = false;
    this._op = 'select';
    this._payload = null;
    this._updateId = null;
    this._selectCols = null;
    this._lookupId = null;
  }

  select(_cols) {
    return this;
  }

  eq(field, value) {
    // Document primary key is $id in Appwrite (mapped to id in mapOutbound).
    if (field === 'id') {
      this.filters.push(Query.equal('$id', String(value)));
      this._lookupId = String(value);
      return this;
    }
    this.filters.push(Query.equal(toAppwriteField(field), value));
    return this;
  }

  ilike(field, value) {
    const cleaned = String(value).replace(/%/g, '').toLowerCase();
    // Appwrite has no ILIKE; use equal on normalized emails when possible
    this.filters.push(Query.equal(toAppwriteField(field), cleaned));
    return this;
  }

  order(field, { ascending = true } = {}) {
    const f = toAppwriteField(field);
    this._order = ascending ? Query.orderAsc(f) : Query.orderDesc(f);
    return this;
  }

  limit(n) {
    this._limit = n;
    return this;
  }

  single() {
    this._single = true;
    this._limit = 1;
    return this;
  }

  maybeSingle() {
    this._maybe = true;
    this._limit = 1;
    return this;
  }

  insert(rows) {
    this._op = 'insert';
    this._payload = Array.isArray(rows) ? rows : [rows];
    return this;
  }

  upsert(row) {
    this._op = 'upsert';
    this._payload = [row];
    return this;
  }

  update(patch) {
    this._op = 'update';
    this._payload = patch;
    return this;
  }

  delete() {
    this._op = 'delete';
    return this;
  }

  then(resolve, reject) {
    return this.execute().then(resolve, reject);
  }

  async execute() {
    try {
      if (this._op === 'select') {
        const queries = [...this.filters, Query.limit(this._limit), Query.offset(this._offset)];
        if (this._order) queries.push(this._order);
        let res;
        try {
          res = await databases.listDocuments(DB_ID, this.collection, queries);
        } catch (listErr) {
          // Fallback: fetch by document id or legacyId (old Supabase UUID links)
          if (this._lookupId && (this._single || this._maybe)) {
            try {
              const doc = await databases.getDocument(DB_ID, this.collection, this._lookupId);
              res = { documents: [doc], total: 1 };
            } catch {
              if (this.collection === 'competitions') {
                const byLegacy = await databases.listDocuments(DB_ID, this.collection, [
                  Query.equal('legacyId', this._lookupId),
                  Query.limit(1),
                ]);
                res = byLegacy;
              } else {
                throw listErr;
              }
            }
          } else {
            throw listErr;
          }
        }

        // If $id filter returned empty (e.g. cached Supabase UUID in the URL), try legacyId
        if (
          (!res.documents || res.documents.length === 0) &&
          this._lookupId &&
          this.collection === 'competitions' &&
          (this._single || this._maybe)
        ) {
          res = await databases.listDocuments(DB_ID, this.collection, [
            Query.equal('legacyId', this._lookupId),
            Query.limit(1),
          ]);
        }

        let data = res.documents.map(mapOutbound);

        // Nested relation stubs used by AdminResults / dashboard
        if (this.collection === 'registrations') {
          data = await Promise.all(
            data.map(async (reg) => {
              let profiles = null;
              let competitions = null;
              let team_members = [];
              try {
                if (reg.user_id) {
                  const p = await databases.listDocuments(DB_ID, 'profiles', [
                    Query.equal('userId', reg.user_id),
                    Query.limit(1),
                  ]);
                  profiles = mapOutbound(p.documents[0]);
                }
              } catch {
                /* ignore */
              }
              try {
                if (reg.competition_id) {
                  const c = await databases.getDocument(DB_ID, 'competitions', reg.competition_id);
                  competitions = mapOutbound(c);
                }
              } catch {
                /* ignore */
              }
              try {
                const tm = await databases.listDocuments(DB_ID, 'team_members', [
                  Query.equal('registrationId', reg.id),
                  Query.limit(50),
                ]);
                team_members = tm.documents.map(mapOutbound);
              } catch {
                /* ignore */
              }
              return { ...reg, profiles, competitions, team_members };
            })
          );
        }

        if (this._single || this._maybe) {
          if (!data[0]) {
            if (this._maybe) return { data: null, error: null };
            return { data: null, error: { message: 'Not found' } };
          }
          return { data: data[0], error: null };
        }
        return { data, error: null };
      }

      if (this._op === 'insert' || this._op === 'upsert') {
        const created = [];
        for (const row of this._payload) {
          if (this._op === 'upsert' && (row.id || row.userId || row.user_id)) {
            // profiles upsert by userId
            if (this.collection === 'profiles') {
              const uid = row.id || row.user_id || row.userId;
              const existing = await databases.listDocuments(DB_ID, 'profiles', [
                Query.equal('userId', uid),
                Query.limit(1),
              ]);
              const mapped = mapInbound({ ...row, userId: uid, id: undefined });
              delete mapped.role;
              if (existing.documents[0]) {
                const updated = await databases.updateDocument(
                  DB_ID,
                  'profiles',
                  existing.documents[0].$id,
                  mapped
                );
                created.push(mapOutbound(updated));
                continue;
              }
            }
          }
          const mapped = mapInbound(row);
          if (this.collection === 'profiles' && row.id) {
            mapped.userId = row.id;
            delete mapped.id;
          }
          const me = await account.get();
          const ownerId = mapped.userId || me.$id;
          const permissions = this.collection === 'competitions'
            ? publicPerms()
            : this.collection === 'profiles'
              ? profilePerms(ownerId)
              : userPerms(ownerId);
          const doc = await databases.createDocument(
            DB_ID,
            this.collection,
            ID.unique(),
            mapped,
            permissions
          );
          created.push(mapOutbound(doc));
        }
        return {
          data: created.length === 1 ? created[0] : created,
          error: null,
        };
      }

      if (this._op === 'update') {
        const listed = await databases.listDocuments(DB_ID, this.collection, [
          ...this.filters,
          Query.limit(50),
        ]);
        const mapped = mapInbound(this._payload);
        if (this.collection === 'profiles') delete mapped.role;
        const updated = [];
        for (const doc of listed.documents) {
          const u = await databases.updateDocument(DB_ID, this.collection, doc.$id, mapped);
          updated.push(mapOutbound(u));
        }
        return { data: updated, error: null };
      }

      if (this._op === 'delete') {
        const listed = await databases.listDocuments(DB_ID, this.collection, [
          ...this.filters,
          Query.limit(50),
        ]);
        for (const doc of listed.documents) {
          await databases.deleteDocument(DB_ID, this.collection, doc.$id);
        }
        return { data: null, error: null };
      }

      return { data: null, error: { message: 'Unknown op' } };
    } catch (e) {
      return { data: null, error: { message: e.message || String(e) } };
    }
  }
}

function storageFrom(_bucket) {
  return {
    upload: async (path, file) => {
      try {
        const doc = await storage.createFile(BUCKET_ID, ID.unique(), file);
        // Store logical path as file name prefix via renaming not supported — return id
        return { data: { path: `${path}::${doc.$id}`, $id: doc.$id }, error: null };
      } catch (e) {
        return { data: null, error: { message: e.message } };
      }
    },
    getPublicUrl: (path) => {
      const fileId = String(path).includes('::') ? String(path).split('::').pop() : path;
      const url = `${storage.getFileView(BUCKET_ID, fileId)}`;
      // appwrite SDK returns URL object / string depending on version
      return { data: { publicUrl: String(url) } };
    },
    remove: async (paths) => {
      try {
        for (const p of paths || []) {
          const fileId = String(p).includes('::') ? String(p).split('::').pop() : p;
          await storage.deleteFile(BUCKET_ID, fileId);
        }
        return { data: null, error: null };
      } catch (e) {
        return { data: null, error: { message: e.message } };
      }
    },
  };
}

export const supabase = {
  from: (table) => new QueryBuilder(table),
  storage: { from: storageFrom },
  auth: {
    signUp: async ({ email, password, options }) => {
      try {
        const name = options?.data?.full_name || email.split('@')[0];
        const user = await account.create(ID.unique(), email, password, name);
        try {
          await account.createEmailPasswordSession(email, password);
        } catch {
          /* may need verification */
        }
        return { data: { user, session: true }, error: null };
      } catch (e) {
        return { data: null, error: { message: e.message } };
      }
    },
    signInWithPassword: async ({ email, password }) => {
      try {
        await account.createEmailPasswordSession(email, password);
        const user = await account.get();
        return { data: { user, session: { user } }, error: null };
      } catch (e) {
        return { data: null, error: { message: e.message } };
      }
    },
    signOut: async () => {
      try {
        await account.deleteSession('current');
        return { error: null };
      } catch (e) {
        return { error: { message: e.message } };
      }
    },
    getSession: async () => {
      try {
        const user = await account.get();
        return { data: { session: { user } } };
      } catch {
        return { data: { session: null } };
      }
    },
    updateUser: async ({ password }) => {
      try {
        if (password) await account.updatePassword(password);
        return { data: {}, error: null };
      } catch (e) {
        return { data: null, error: { message: e.message } };
      }
    },
    resetPasswordForEmail: async (email) => {
      try {
        await sendOtpEmail(email, 'Student', 'recovery');
        return { data: {}, error: null };
      } catch (e) {
        return { data: null, error: { message: e.message } };
      }
    },
    resend: async ({ type, email }) => {
      try {
        await sendOtpEmail(email, 'Student', type === 'signup' ? 'signup' : 'recovery');
        return { data: {}, error: null };
      } catch (e) {
        return { data: null, error: { message: e.message } };
      }
    },
    verifyOtp: async ({ email, token, type }) => {
      try {
        await verifyOtpEmail(email, token, type === 'recovery' ? 'recovery' : 'signup');
        return { data: {}, error: null };
      } catch (e) {
        return { data: null, error: { message: e.message } };
      }
    },
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
  },
};

export default supabase;
