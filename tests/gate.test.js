// The sign-in screen stands alone: nothing of the app is drawn or reachable before someone signs in.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const html = read('index.html'), css = read('styles.css'), sync = read('sync.js');
let pass = 0, fail = 0;
function t(name, fn) { try { fn(); pass++; console.log('  ok  ', name); } catch (e) { fail++; console.log('  FAIL', name, '\n       ', e.message); } }

console.log('Sign-in screen');
t('the gate is set in <head>, before any of the app is drawn', () => {
  const head = html.slice(0, html.indexOf('</head>'));
  assert.ok(/localStorage\.getItem\('tomestead\.uid'\)[^<]*classList\.add\('auth-gate'\)/.test(head));
  assert.ok(html.indexOf("classList.add('auth-gate')") < html.indexOf('<body'));
});
t('while gated, everything but the sign-in screen is hidden', () => {
  assert.ok(/html\.auth-gate body > :not\(#gate\)[^{]*html\.gate-on body > :not\(#gate\)\s*\{\s*display:\s*none !important;/.test(css));
});
t('sync.js lifts the gate when accounts are off or someone is signed in', () => {
  assert.ok(sync.includes("classList.toggle('auth-gate', enabled && !uid && !guest)"));
});
t('looking around without an account is offered only inside the iOS app', () => {
  assert.ok(/const guest = enabled && !uid && !!NATIVE\.on && ls\.get\(GUEST_KEY\) === '1'/.test(sync));
  assert.ok(/guestLink = \(\) => \(NATIVE\.on \?/.test(sync));
});
t('the app behind the sign-in card is inert while it is up, and wakes when it goes', () => {
  const show = sync.slice(sync.indexOf('function show('), sync.indexOf('function hide('));
  const hide = sync.slice(sync.indexOf('function hide('), sync.indexOf('function busy('));
  assert.ok(/if \(el !== g\) el\.inert = true/.test(show));
  assert.ok(/el\.inert = false/.test(hide));
});
t('scrolling the sign-in screen never carries on to the page', () => {
  assert.ok(/\.gate\s*\{\s*overscroll-behavior:\s*contain/.test(css));
});
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
