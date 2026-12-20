import { fail } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';
import { listAll, parseJson } from '../lib/league.js';
import { publicTrust } from '../lib/platform.js';

function rankingPoints(competition, placement) {
  const raw = competition?.rankingStructure;
  const ranks = Array.isArray(raw) ? raw : parseJson(raw, null);
  const list = Array.isArray(ranks) ? ranks : [
    { placement: 1, points: 100 },
    { placement: 2, points: 60 },
    { placement: 3, points: 40 },
  ];
  const match = list.find((row) => Number(row.placement) === Number(placement));
  if (match) return Number(match.points) || 0;
  if (Number(placement) === 1) return 100;
  if (Number(placement) === 2) return 60;
  if (Number(placement) === 3) return 40;
  return 0;
}

function addPoints(scores, userId, profile, isWin, placement, competition) {
  if (!userId) return;
  const current = scores.get(userId) || {
    userId,
    name: profile?.fullName || 'Student',
    avatar: profile?.avatarUrl || null,
    participations: 0,
    wins: 0,
    points: 0,
    placement: null,
  };
  current.participations += 1;
  current.points += 10;
  if (isWin) {
    current.wins += 1;
    current.points += rankingPoints(competition, placement);
    if (!current.placement || Number(placement) < Number(current.placement)) current.placement = Number(placement);
  }
  scores.set(userId, current);
}

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  if (req.method !== 'GET') {
    fail(res, 405, 'Method not allowed');
    return;
  }
  try {
    const view = String(req.query?.view || 'competition');
    const competitionId = String(req.query?.competitionId || '');
    const [profiles, registrations, competitions, members, contributions, entitlements] = await Promise.all([
      listAll('profiles'),
      listAll('registrations'),
      listAll('competitions'),
      listAll('team_members').catch(() => []),
      listAll('contribution_requests').catch(() => []),
      listAll('member_entitlements').catch(() => []),
    ]);
    const profileByUser = new Map(profiles.map((row) => [row.userId, row]));
    const profileByEmail = new Map(profiles.filter((row) => row.email).map((row) => [String(row.email).toLowerCase(), row]));
    const competitionById = new Map(competitions.map((row) => [row.$id, row]));
    const membersByReg = new Map();
    for (const member of members) {
      const list = membersByReg.get(member.registrationId) || [];
      list.push(member);
      membersByReg.set(member.registrationId, list);
    }

    const publicCompetitions = competitions.map((row) => ({
      id: row.$id,
      title: row.title,
      status: row.status,
    }));

    if (view === 'hall') {
      const scores = new Map();
      for (const reg of registrations) {
        const competition = competitionById.get(reg.competitionId);
        const isWin = reg.status === 'winner' || reg.status === 'runner_up';
        addPoints(scores, reg.userId, profileByUser.get(reg.userId), isWin, reg.placement, competition);
      }
      for (const row of contributions.filter((item) => item.status === 'approved')) {
        const profile = profileByUser.get(row.userId);
        const userId = profile?.userId || row.userId;
        if (!userId) continue;
        const current = scores.get(userId) || {
          userId,
          name: profile?.fullName || 'Student',
          avatar: profile?.avatarUrl || null,
          participations: 0,
          wins: 0,
          points: 0,
        };
        current.points += 15;
        scores.set(userId, current);
      }
      for (const row of entitlements) {
        const profile = profileByUser.get(row.userId);
        const current = scores.get(row.userId) || {
          userId: row.userId,
          name: profile?.fullName || 'Student',
          avatar: profile?.avatarUrl || null,
          participations: 0,
          wins: 0,
          points: 0,
        };
        current.points += Number(row.gigsCompleted || 0) * 20;
        if (row.verifiedStudent) current.points += 5;
        current.trust = publicTrust(row);
        scores.set(row.userId, current);
      }
      const hall = [...scores.values()].sort((a, b) => b.points - a.points);
      res.setHeader('Cache-Control', 'public, max-age=60');
      res.status(200).json({ view: 'hall', competitions: publicCompetitions, leaderboard: hall });
      return;
    }

    const selected = competitionId || competitions.find((row) => row.status === 'completed')?.$id || competitions[0]?.$id || '';
    const scores = new Map();
    for (const reg of registrations.filter((row) => !selected || row.competitionId === selected)) {
      const competition = competitionById.get(reg.competitionId);
      const isWin = reg.status === 'winner' || reg.status === 'runner_up';
      addPoints(scores, reg.userId, profileByUser.get(reg.userId), isWin, reg.placement, competition);
      if (competition?.type === 'team') {
        for (const member of membersByReg.get(reg.$id) || []) {
          const profile = member.memberEmail ? profileByEmail.get(String(member.memberEmail).toLowerCase()) : null;
          if (profile?.userId) addPoints(scores, profile.userId, profile, isWin, reg.placement, competition);
        }
      }
    }
    const leaderboard = [...scores.values()].sort((a, b) => {
      if (a.placement && b.placement) return a.placement - b.placement;
      if (a.placement) return -1;
      if (b.placement) return 1;
      return b.points - a.points;
    });
    const podium = leaderboard.filter((row) => row.placement && row.placement <= 3).slice(0, 3);
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.status(200).json({
      view: 'competition',
      competitionId: selected,
      competition: publicCompetitions.find((row) => row.id === selected) || null,
      competitions: publicCompetitions,
      podium,
      leaderboard,
    });
  } catch {
    fail(res, 500, 'Leaderboard could not be loaded');
  }
}
