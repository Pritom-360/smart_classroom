import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const TITLES = [
  [/^\/$/, 'Compete'],
  [/^\/compete\/.+/, 'Challenge'],
  [/^\/compete$/, 'Compete'],
  [/^\/courses$/, 'Learn'],
  [/^\/workshops$/, 'Workshops'],
  [/^\/cart$/, 'Cart'],
  [/^\/classroom$/, 'Classroom'],
  [/^\/my-courses$/, 'My courses'],
  [/^\/welcome$/, 'My plan'],
  [/^\/league/, 'League'],
  [/^\/(gigs|microjobs)\/.+/, 'Microjob'],
  [/^\/(gigs|microjobs)$/, 'Microjobs'],
  [/^\/pro$/, 'Pro Pass'],
  [/^\/verify$/, 'Verify student'],
  [/^\/leaderboard$/, 'League'],
  [/^\/profile/, 'League profile'],
  [/^\/u\//, 'Profile'],
  [/^\/login$/, 'Sign in'],
  [/^\/register$/, 'Join'],
  [/^\/reset-password$/, 'Reset password'],
  [/^\/viewer$/, 'Study viewer'],
  [/^\/contribute$/, 'Contribute'],
  [/^\/dashboard$/, 'Dashboard'],
  [/^\/library$/, 'Library'],
  [/^\/admin/, 'Admin'],
];

export default function RouteTitle() {
  const location = useLocation();
  useEffect(() => {
    const match = TITLES.find(([pattern]) => pattern.test(location.pathname));
    document.title = `${match ? match[1] : 'SRLeague'} | SRLeague`;
  }, [location.pathname]);
  return null;
}
