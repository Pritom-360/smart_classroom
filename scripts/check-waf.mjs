import { decideAction, inspectInput } from '../lib/security/waf.js';

const attack = decideAction(
  inspectInput({
    url: '/api/x?q=1 union select password',
    userAgent: 'sqlmap/1.7',
    body: '<script>alert(1)</script>',
    ip: '1.1.1.1',
    countRate: false,
  }),
  { dataShield: true }
);
const benign = inspectInput({
  url: '/api/learn-public',
  userAgent: 'Mozilla/5.0',
  body: JSON.stringify({ name: "O'Brien" }),
  ip: '2.2.2.2',
  countRate: false,
});
console.log(JSON.stringify({ attack, benign: benign.length }));
