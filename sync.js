/* Tomestead accounts: sign-in, account deletion, and a cloud copy of each
   library (Firebase). Stays switched off until firebase-config.js is filled in,
   and then the app works exactly as before: everything in this browser only.

   How syncing works: the app keeps using its own copy in this browser (so it
   opens instantly and works offline). This file mirrors that copy to Firestore
   and brings in changes made on other devices. For every book it remembers a
   fingerprint of the last version both sides agreed on, so it can tell
   "changed here" from "changed somewhere else". If the same book was changed in
   both places before they could sync, the change made on this device wins. */
(() => {
  'use strict';
  const CFG = window.TOMESTEAD_FIREBASE;
  const NATIVE = window.TomesteadNative || { on: false };   // the iOS app (native.js)
  // the iOS app carries its own copy of the SDK (scripts/build-www.mjs), so it starts offline too
  const SDK = NATIVE.on ? './vendor/firebasejs/13.3.0/' : 'https://www.gstatic.com/firebasejs/13.3.0/';
  const enabled = !!(CFG && CFG.apiKey && CFG.projectId && CFG.appId);
  const UID_KEY = 'tomestead.uid';

  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
    del(k) { try { localStorage.removeItem(k); } catch {} },
  };
  const uid = enabled ? ls.get(UID_KEY) : null;
  // Looking around without an account (the iOS app only; App Review asks for it, guideline 5.1.1): the
  // app runs as it does with accounts switched off, everything on this device. Signing in later offers
  // to bring those books along (app.js offerLegacy).
  const GUEST_KEY = 'tomestead.guest', GUEST_USED = 'tomestead.guest.used';
  const guest = enabled && !uid && !!NATIVE.on && ls.get(GUEST_KEY) === '1';
  function goGuest() { ls.set(GUEST_KEY, '1'); ls.set(GUEST_USED, '1'); try { sessionStorage.removeItem('tomestead.intro'); } catch {} location.reload(); }
  function leaveGuest() { ls.del(GUEST_KEY); location.reload(); }   // back to the sign-in card; the books stay put
  const guestLink = () => (NATIVE.on ? '<p class="gate-links gate-guest"><button type="button" class="linkish" data-g="guest">Look around without an account</button></p>' : '');
  // nobody signed in on this device yet: hold the opening scene until they are
  // (index.html already set this in <head>, so nothing of the app shows first; take it back off if accounts are off or someone is signed in)
  document.documentElement.classList.toggle('auth-gate', enabled && !uid && !guest);

  // ---------- fingerprints ----------
  const plain = (o) => JSON.parse(JSON.stringify(o ?? null));   // what Firestore can store (no undefined)
  function stable(v) {
    if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
    return JSON.stringify(v);
  }
  function fingerprint(o) {
    const s = stable(plain(o));
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36) + '.' + s.length.toString(36);
  }

  // what this device last agreed on with the cloud: { books: {id: fingerprint}, settings: fingerprint|null }
  const STATE_KEY = 'tomestead.synced.v1:' + uid;
  let state = { books: {}, settings: null };
  try { const s = JSON.parse(ls.get(STATE_KEY)); if (s && s.books) state = { books: s.books, settings: s.settings ?? null }; } catch {}
  const saveState = () => ls.set(STATE_KEY, JSON.stringify(state));

  // ---------- the sign-in card ----------
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let gate = null;
  function gateEl() {
    if (gate) return gate;
    gate = document.createElement('div');
    gate.id = 'gate';
    gate.className = 'gate';
    gate.setAttribute('role', 'dialog');
    gate.setAttribute('aria-modal', 'true');
    gate.setAttribute('aria-labelledby', 'gateBrand');
    gate.innerHTML = `<div class="gate-card paper-panel">
        <h1 id="gateBrand" class="gate-brand">Tomestead</h1>
        <p class="gate-sub">A home for every book you’ve read</p>
        <p class="gate-pitch">A cozy reading room for the books you’ve read, are reading and want to read. Log reviews and favorite lines, keep a streak, set goals, and see your year in books. No ads, no feed.</p>
        <div class="gate-body"></div>
      </div>`;
    document.body.appendChild(gate);
    gate.addEventListener('submit', onGateSubmit);
    gate.addEventListener('click', onGateClick);
    return gate;
  }
  // A device nobody has ever signed in on opens on "Create an account" (most people there are new);
  // anyone who has signed in here before, or has an account already, gets "Sign in"
  const SEEN_KEY = 'tomestead.signedInBefore';
  let mode = uid || ls.get(SEEN_KEY) ? 'signin' : 'create';     // signin | create | reset
  let pendingUser = null;
  function show(view, opts = {}) {
    const g = gateEl();
    g.hidden = false;
    document.documentElement.classList.add('gate-on');
    for (const el of document.body.children) if (el !== g) el.inert = true;
    const body = g.querySelector('.gate-body');
    const err = opts.error ? `<p class="form-error" role="alert">${esc(opts.error)}</p>` : '';
    const note = opts.note ? `<p class="gate-note" role="status">${esc(opts.note)}</p>` : '';
    if (view === 'wait') {
      body.innerHTML = `<p class="gate-msg">${esc(opts.text || 'Opening your library…')}</p>`;
    } else if (view === 'signin') {
      const create = mode === 'create', reset = mode === 'reset';
      body.innerHTML = `
        ${NATIVE.on && !reset ? `<button type="button" class="btn gate-apple" data-g="apple">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M16.37 12.6c-.02-2.2 1.8-3.27 1.88-3.32-1.03-1.5-2.62-1.7-3.18-1.72-1.35-.14-2.64.8-3.33.8-.69 0-1.74-.78-2.87-.76-1.47.02-2.83.86-3.59 2.18-1.54 2.66-.39 6.6 1.1 8.76.73 1.05 1.6 2.24 2.73 2.2 1.1-.05 1.51-.71 2.84-.71 1.32 0 1.7.71 2.86.69 1.18-.02 1.93-1.07 2.65-2.13.84-1.22 1.18-2.4 1.2-2.47-.03-.01-2.3-.88-2.29-3.52zM14.2 6.13c.6-.73 1.01-1.75.9-2.76-.87.04-1.92.58-2.54 1.31-.56.64-1.05 1.67-.92 2.66.97.08 1.96-.49 2.56-1.21z"/></svg>
          Sign in with Apple</button>` : ''}
        ${reset || (NATIVE.on && !NATIVE.googleReady()) ? '' : `<button type="button" class="btn gate-google" data-g="google">
          <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
          Continue with Google</button>`}
        ${!reset ? '<p class="gate-or"><span>or use your email</span></p>' : ''}
        <form class="gate-form" novalidate>
          ${reset ? '<p class="gate-msg">Enter your email and we’ll send you a link to choose a new password.</p>' : ''}
          <div class="field"><label for="gEmail">Email</label>
            <input id="gEmail" type="email" autocomplete="email" inputmode="email" required value="${esc(opts.email || '')}"></div>
          ${reset ? '' : `<div class="field"><label for="gPass">Password${create ? ' <span class="opt">(at least 6 characters)</span>' : ''}</label>
            <input id="gPass" type="password" autocomplete="${create ? 'new-password' : 'current-password'}" required minlength="6"></div>`}
          ${create ? `<p class="gate-msg gate-tip">We’ll email you a link to confirm it’s you. If it isn’t there in a minute, check your spam or promotions folder.${NATIVE.on && !NATIVE.googleReady() ? '' : ' (Continue with Google skips this step.)'}</p>` : ''}
          ${err}${note}
          <div class="actions">
            <button type="submit" class="btn btn-ink gate-submit">${create ? 'Create my account' : reset ? 'Send the link' : 'Sign in'}</button>
          </div>
        </form>
        <p class="gate-links">
          ${create ? '<button type="button" class="linkish" data-g="mode-signin">I already have an account</button>'
            : reset ? '<button type="button" class="linkish" data-g="mode-signin">Back to sign in</button>'
            : '<button type="button" class="linkish" data-g="mode-create">New here? Create an account</button><button type="button" class="linkish" data-g="mode-reset">Forgot password?</button>'}
        </p>${reset ? '' : guestLink()}`;
    } else if (view === 'verify') {
      body.innerHTML = `
        <h2 class="gate-h">Check your email</h2>
        <p class="gate-msg">We sent a link to <strong>${esc(opts.email)}</strong>. Open it to confirm it’s you, then come back and tap Continue.</p>
        <p class="gate-msg gate-tip">Not there? It sometimes lands in spam or promotions, from a firebaseapp.com address.</p>
        ${err}${note}
        <div class="actions center">
          <button type="button" class="btn btn-ink" data-g="verified">Continue</button>
          <button type="button" class="btn btn-ghost" data-g="resend">Send it again</button>
        </div>
        <p class="gate-links"><button type="button" class="linkish" data-g="signout">Use a different account</button></p>`;
    } else if (view === 'offline') {
      body.innerHTML = `
        <p class="gate-msg">${esc(opts.text || 'Connect to the internet to sign in.')}</p>
        <div class="actions center"><button type="button" class="btn btn-ink" data-g="reload">Try again</button></div>${guestLink()}`;
    }
    const first = body.querySelector('.form-error') ? body.querySelector('#gEmail, #gPass') : body.querySelector('[data-g="google"], #gEmail, [data-g="verified"]');
    if (first && opts.focus !== false) setTimeout(() => first.focus(), 30);
  }
  function hide() {
    if (gate) gate.hidden = true;
    document.documentElement.classList.remove('gate-on');
    for (const el of document.body.children) el.inert = false;
  }
  function busy(on) {
    if (!gate) return;
    gate.querySelectorAll('button').forEach(b => { b.disabled = on; });
    gate.classList.toggle('busy', on);
  }

  function friendly(e) {
    const c = (e && e.code) || '';
    if (c === 'auth/popup-closed-by-user' || c === 'auth/cancelled-popup-request') return '';
    if (NATIVE.on && /cancel|1001/i.test(String((e && e.message) || ''))) return '';   // closed the Google or Apple sheet
    if (c === 'tomestead/no-google' || c === 'tomestead/no-token') return e.message;
    if (c === 'auth/invalid-credential' || c === 'auth/wrong-password' || c === 'auth/user-not-found' || c === 'auth/invalid-login-credentials') return 'That email and password don’t match. Check them, or tap “Forgot password?”.';
    if (c === 'auth/email-already-in-use') return 'That email already has an account. Enter its password to sign in.';
    if (c === 'auth/weak-password') return 'Choose a password with at least 6 characters.';
    if (c === 'auth/invalid-email' || c === 'auth/missing-email') return 'That doesn’t look like an email address.';
    if (c === 'auth/missing-password') return 'Enter your password.';
    if (c === 'auth/popup-blocked') return 'Your browser blocked the Google window. Allow pop-ups for this site, or sign in with your email below.';
    if (c === 'auth/unauthorized-domain' || c === 'auth/operation-not-allowed') return 'This sign-in option isn’t switched on yet. Use the other option, or ask whoever runs Tomestead to finish setting it up.';
    if (c === 'auth/operation-not-supported-in-this-environment') return 'Google sign-in can’t open from here. Sign in with your email below instead.';
    if (c === 'auth/network-request-failed') return 'No internet connection. Connect and try again.';
    if (c === 'auth/too-many-requests') return 'Too many tries in a row. Wait a minute, then try again.';
    if (c === 'auth/user-disabled') return 'This account has been turned off.';
    return 'Something went wrong signing in. Please try again.';
  }

  // ---------- Firebase ----------
  let fb = null;        // { A, F, S, auth, db, storage }
  let user = null;
  let hooks = null;
  let ready = false;
  let family = false;   // in a household (see the family room and paintings)
  let legacyFamily = false;   // marked family: true on the old guest list: moves into the founders household
  let admin = false;    // admin: true on the guest list: can read the error reports and feedback
  let leaving = false;  // deleting the account: nothing more goes up to the cloud

  async function load() {
    const [App, A, F, S] = await Promise.all(['app', 'auth', 'firestore', 'storage'].map(n => import(`${SDK}firebase-${n}.js`)));
    const app = App.initializeApp(CFG);
    // in the iOS app Google sign-in is native (native.js), so no pop-up resolver: it can stall
    // Firebase's start-up inside the app's web view
    const auth = A.initializeAuth(app, NATIVE.on
      ? { persistence: [A.indexedDBLocalPersistence, A.browserLocalPersistence] }
      : { persistence: [A.indexedDBLocalPersistence, A.browserLocalPersistence], popupRedirectResolver: A.browserPopupRedirectResolver });
    let db;
    try { db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) }); }
    catch { db = F.getFirestore(app); }
    fb = { A, F, S, auth, db, storage: S.getStorage(app) };
  }

  async function start(h) {
    hooks = h;
    if (!enabled || guest) return;
    if (!uid) show('wait', { text: 'Opening the front door…' });
    try {
      await load();
    } catch (e) {
      console.warn('Tomestead: couldn’t load sign-in', e);
      if (!uid) show('offline', { text: 'Tomestead needs an internet connection the first time you sign in.' });
      return;   // already signed in: keep going with this device's copy
    }
    fb.A.onAuthStateChanged(fb.auth, (u) => { onUser(u).catch(e => console.warn('Tomestead:', e)); });
  }

  async function checkFamily(u) {
    // Anyone with a confirmed email can use Tomestead. The guest list (invites/<email>) now only
    // marks family (family: true), who share the family paintings and shelves.
    // true when checked, or null when we can't tell (offline)
    const email = String(u.email || '').toLowerCase();
    legacyFamily = false;
    if (!email) return true;
    try {
      const snap = await fb.F.getDoc(fb.F.doc(fb.db, 'invites', email));
      legacyFamily = snap.exists() && (snap.data() || {}).family === true;
      admin = snap.exists() && (snap.data() || {}).admin === true;
      return true;
    } catch (e) {
      if (e && e.code === 'permission-denied') return true;
      return null;
    }
  }

  async function onUser(u) {
    if (!u) {
      if (leaving) return;   // deleteAccount finishes up and reloads
      user = null;
      if (uid) { ls.del(UID_KEY); location.reload(); return; }   // signed out (or the sign-in expired)
      show('signin');
      return;
    }
    if (!u.emailVerified) {
      // they may have tapped the link since this device last checked
      try { await u.reload(); if (u.emailVerified) await u.getIdToken(true); } catch {}
    }
    if (!u.emailVerified) { pendingUser = u; show('verify', { email: u.email }); return; }
    const ok = await checkFamily(u);
    if (ok === null && u.uid !== uid) { show('offline', { text: 'Connect to the internet to finish signing in.' }); return; }
    if (u.uid !== uid) {
      // first sign-in on this device, or someone else's library: start fresh from their copy
      ls.set(UID_KEY, u.uid);
      try { sessionStorage.removeItem('tomestead.intro'); } catch {}
      show('wait');
      location.reload();
      return;
    }
    user = u;
    pendingUser = null;
    ls.set(SEEN_KEY, '1');
    hide();
    listen();
    if (admin) window.dispatchEvent(new CustomEvent('tomestead:admin'));
    loadHousehold().then(() => { loadFamily(); loadFamilyShelves(); publishShelf(); });
  }

  async function onGateSubmit(e) {
    e.preventDefault();
    if (!fb) return;
    const { A, auth } = fb;
    const email = (gate.querySelector('#gEmail') || {}).value?.trim() || '';
    const pass = (gate.querySelector('#gPass') || {}).value || '';
    busy(true);
    try {
      if (mode === 'reset') {
        await A.sendPasswordResetEmail(auth, email);
        mode = 'signin';
        show('signin', { email, note: 'If that email has an account, a reset link is on its way. Check your inbox.' });
      } else if (mode === 'create') {
        const cred = await A.createUserWithEmailAndPassword(auth, email, pass);
        try { await A.sendEmailVerification(cred.user); } catch {}
      } else {
        await A.signInWithEmailAndPassword(auth, email, pass);
      }
    } catch (err) {
      if (err && err.code === 'auth/email-already-in-use') mode = 'signin';
      show('signin', { email, error: friendly(err) });
    } finally { busy(false); }
  }

  // back from the mail app after tapping the link: check straight away, no need to tap Continue
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden || !fb || !pendingUser || !gate || gate.hidden) return;
    const u = fb.auth.currentUser;
    if (!u || u.uid !== pendingUser.uid) return;
    try {
      await u.reload();
      if (u.emailVerified) { await u.getIdToken(true); await onUser(u); }
    } catch {}
  });

  async function onGateClick(e) {
    const b = e.target.closest('[data-g]');
    if (!b) return;
    if (b.dataset.g === 'guest') return goGuest();
    if (b.dataset.g === 'reload') return location.reload();
    if (!fb) return;
    const { A, auth } = fb;
    const act = b.dataset.g;
    if (act.startsWith('mode-')) {
      const email = (gate.querySelector('#gEmail') || {}).value || '';
      mode = act.slice(5);
      return show('signin', { email });
    }
    busy(true);
    try {
      if (act === 'apple') {
        const c = await NATIVE.appleCredential();
        const cred = await A.signInWithCredential(auth, new A.OAuthProvider('apple.com').credential({ idToken: c.idToken, rawNonce: c.rawNonce }));
        // Apple shares the name only the first time: keep it on the account
        if (c.name && cred.user && !cred.user.displayName) { try { await A.updateProfile(cred.user, { displayName: c.name }); } catch {} }
      } else if (act === 'google' && NATIVE.on) {
        const token = await NATIVE.googleIdToken();
        await A.signInWithCredential(auth, A.GoogleAuthProvider.credential(token));
      } else if (act === 'google') {
        const p = new A.GoogleAuthProvider();
        p.setCustomParameters({ prompt: 'select_account' });
        await A.signInWithPopup(auth, p);
      } else if (act === 'verified') {
        const u = auth.currentUser;
        if (!u) return;
        await u.reload();
        await u.getIdToken(true);   // so the security rules see the confirmed email
        if (u.emailVerified) await onUser(u);
        else show('verify', { email: u.email, error: 'That email isn’t confirmed yet. Open the link we sent (check spam, too), then tap Continue.' });
      } else if (act === 'resend') {
        const u = auth.currentUser;
        if (u) await A.sendEmailVerification(u);
        show('verify', { email: u && u.email, note: 'Sent. It can take a minute to arrive.' });
      } else if (act === 'signout') {
        await A.signOut(auth);
        mode = 'signin';
      }
    } catch (err) {
      const msg = friendly(err);
      if (act === 'google' || act === 'apple') { if (msg) show('signin', { error: msg }); }
      else if (pendingUser && act !== 'signout') show('verify', { email: pendingUser.email, error: msg });
    } finally { busy(false); }
  }

  // ---------- deleting the account ----------
  // Removes everything this account keeps in the cloud: its library (users/<uid> and its books),
  // its cover photos (covers/<uid>/), its family shelf and the family paintings it added, then the
  // sign-in itself, and finally this device's copy. Feedback and error reports can't be read back
  // from the app (see the rules), so the privacy policy says they're removed on request.
  const usesPassword = () => !!(fb && fb.auth.currentUser
    && (fb.auth.currentUser.providerData || []).some((p) => p && p.providerId === 'password'));
  const usesApple = () => !!(fb && fb.auth.currentUser
    && (fb.auth.currentUser.providerData || []).some((p) => p && p.providerId === 'apple.com'));
  let appleCode = '';
  async function deleteAccount(password) {
    const u = fb && fb.auth.currentUser;
    if (!user || !u) throw Object.assign(new Error('Sign in first.'), { code: 'tomestead/signed-out' });
    const { A, F, S, db, storage } = fb;
    // Firebase deletes a sign-in only if it was used in the last few minutes, so confirm it first
    if (usesPassword()) {
      if (!password) throw Object.assign(new Error('Enter your password to confirm.'), { code: 'auth/missing-password' });
      await A.reauthenticateWithCredential(u, A.EmailAuthProvider.credential(u.email, password));
    } else if (NATIVE.on && usesApple()) {
      const c = await NATIVE.appleCredential();
      await A.reauthenticateWithCredential(u, new A.OAuthProvider('apple.com').credential({ idToken: c.idToken, rawNonce: c.rawNonce }));
      appleCode = c.code;
    } else if (NATIVE.on && NATIVE.googleReady && NATIVE.googleReady()) {
      await A.reauthenticateWithCredential(u, A.GoogleAuthProvider.credential(await NATIVE.googleIdToken()));
    } else if (!NATIVE.on) {
      await A.reauthenticateWithPopup(u, new A.GoogleAuthProvider());
    }
    leaving = true;
    clearTimeout(timer); clearTimeout(shelfTimer);
    const me = u.uid;
    try {
      // the library
      const snap = await F.getDocs(F.collection(db, 'users', me, 'books'));
      for (let i = 0; i < snap.docs.length; i += 400) {
        const batch = F.writeBatch(db);
        snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
      await F.deleteDoc(F.doc(db, 'users', me));
      // family paintings this account added, and its family shelf
      if (household) {
        for (const p of famList.filter((x) => x.by === me && !x.src)) {
          await F.deleteDoc(F.doc(db, 'households', household.id, 'paintings', p.id)).catch(() => {});
          if (p.path) await S.deleteObject(S.ref(storage, p.path)).catch(() => {});
        }
        await leaveHousehold().catch(() => {});
      }
      // cover photos: the ones this device knows about, plus anything else in the folder
      const paths = new Set((hooks.books() || []).map((b) => b && b.art && b.art.path).filter((p) => typeof p === 'string' && p.startsWith(`covers/${me}/`)));
      try { (await S.listAll(S.ref(storage, `covers/${me}`))).items.forEach((r) => paths.add(r.fullPath)); } catch {}
      await Promise.all([...paths].map((p) => S.deleteObject(S.ref(storage, p)).catch(() => {})));
      // and the sign-in (for Apple, also tell Apple to forget Tomestead's access, as Apple asks)
      if (appleCode && A.revokeAccessToken) { try { await A.revokeAccessToken(fb.auth, appleCode); } catch (e) { console.warn('Tomestead: Apple revoke', e); } }
      await A.deleteUser(u);
    } catch (e) {
      // stopped part-way: send this device's whole copy up again so nothing is lost
      leaving = false;
      state = { books: {}, settings: null };
      saveState();
      schedule();
      throw e;
    }
    // this device's copy of the library and everything else kept for this account
    try {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && k.startsWith('tomestead.') && k.endsWith(':' + me)) localStorage.removeItem(k);
      }
    } catch {}
    ls.del(UID_KEY);
    try { await F.terminate(db); await F.clearIndexedDbPersistence(db); } catch {}
    location.reload();
  }

  async function signOut() {
    if (fb) { try { await fb.A.signOut(fb.auth); } catch {} }
    ls.del(UID_KEY);
    location.reload();
  }

  // ---------- keeping the two copies in step ----------
  const userDoc = () => fb.F.doc(fb.db, 'users', user.uid);
  const bookDoc = (id) => fb.F.doc(fb.db, 'users', user.uid, 'books', id);
  let booksSeen = false, settingsSeen = false, serverBooksSeen = false;

  // ---------- when the cloud won't take something ----------
  // Writes that fail for a reason the cloud gives (not just being offline: those wait and go by
  // themselves) are kept here, retried, reported once, and shown in a small note so nobody thinks
  // their library is backed up when it isn't.
  const stuck = new Map();   // book id or 'settings' -> error code
  let stuckEl = null, retryTimer = null, retryDelay = 15000;
  function syncTrouble(key, err, where) {
    const code = (err && err.code) || 'unknown';
    stuck.set(key, code);
    reportError({ msg: `sync: ${where} failed (${code})`.slice(0, 1000), where: 'sync' });
    showStuck();
    clearTimeout(retryTimer);
    retryTimer = setTimeout(() => { retryDelay = Math.min(retryDelay * 2, 600000); flush(); }, retryDelay);
  }
  const SYNCED_KEY = 'tomestead.lastSynced';
  function syncOk(key) {
    try { localStorage.setItem(SYNCED_KEY + (uid ? ':' + uid : ''), String(Date.now())); } catch {}
    if (!stuck.delete(key)) return;
    if (!stuck.size) { retryDelay = 15000; clearTimeout(retryTimer); }
    showStuck();
  }
  function showStuck() {
    const keys = [...stuck.keys()].filter(k => k !== 'wipe');   // (a held-back wipe is reported, not shown)
    if (!keys.length) { if (stuckEl) stuckEl.hidden = true; return; }
    if (!stuckEl) {
      stuckEl = document.createElement('button');
      stuckEl.type = 'button';
      stuckEl.className = 'sync-stuck';
      stuckEl.setAttribute('role', 'status');
      stuckEl.addEventListener('click', () => { retryDelay = 15000; stuckEl.textContent = 'Trying again…'; flush(); setTimeout(showStuck, 4000); });
      document.body.appendChild(stuckEl);
    }
    const n = keys.filter(k => k !== 'settings').length;
    stuckEl.textContent = (n ? `${n} ${n === 1 ? 'change hasn’t' : 'changes haven’t'} saved to your account yet.` : 'Your settings haven’t saved to your account yet.') + ' They’re safe on this device. Tap to try again.';
    stuckEl.hidden = false;
  }

  let unsubs = [];
  function listen() {
    const { F } = fb;
    unsubs.forEach(u => { try { u(); } catch {} });
    unsubs = [];
    const markReady = (force) => {
      if (ready || !(force || (booksSeen && settingsSeen))) return;
      ready = true;
      flush();
      publishShelf();
      flushNotes();
      hooks.onReady && hooks.onReady();
    };
    // a listener that stops (the cloud refused, the sign-in lapsed) starts again after a pause
    let relisten = null;
    const stopped = (what) => (err) => {
      console.warn(`Tomestead: ${what} sync stopped`, err);
      reportError({ msg: `sync: ${what} listener stopped (${(err && err.code) || 'unknown'})`, where: 'sync' });
      if (relisten || leaving || !user) return;
      relisten = setTimeout(() => { if (user && !leaving) listen(); }, 30000);
    };
    unsubs.push(F.onSnapshot(F.collection(fb.db, 'users', user.uid, 'books'), { includeMetadataChanges: true },
      (snap) => { onBooks(snap); booksSeen = true; markReady(); },
      stopped('book')));
    unsubs.push(F.onSnapshot(userDoc(), { includeMetadataChanges: true },
      (snap) => { onSettings(snap); markReady(); },
      stopped('settings')));
    // offline on a fresh device: don't keep the app waiting
    // (settings stay unsent until the server has answered once, so a new device can't overwrite them)
    setTimeout(() => markReady(true), 8000);
  }

  function onBooks(snap) {
    if (leaving) return;   // deleting the account: keep this device's copy until it's done
    const local = new Map(hooks.books().map(b => [b.id, b]));
    const dirty = (id) => {
      const b = local.get(id);
      return b ? fingerprint(b) !== state.books[id] : state.books[id] !== undefined;
    };
    const upserts = [], removes = [];
    snap.docChanges().forEach(ch => {
      const d = ch.doc;
      if (d.metadata.hasPendingWrites) return;            // our own change, on its way up
      const id = d.id;
      const changedHere = dirty(id);
      if (ch.type === 'removed') {
        if (changedHere) return;                          // edited here since: keep it, it gets sent back up
        if (local.has(id)) removes.push(id);
        delete state.books[id];
        return;
      }
      const data = Object.assign(d.data(), { id });
      const fp = fingerprint(data);
      if (state.books[id] === fp) return;
      const lb = local.get(id);
      if (lb && fingerprint(lb) === fp) { state.books[id] = fp; return; }
      if (changedHere) return;                            // this device's edit wins
      upserts.push(data);
      state.books[id] = fp;
    });
    // the first full answer from the server also tells us what was deleted elsewhere
    if (!snap.metadata.fromCache && !serverBooksSeen) {
      serverBooksSeen = true;
      const there = new Set(snap.docs.map(d => d.id));
      for (const id of Object.keys(state.books)) {
        if (there.has(id)) continue;
        const lb = local.get(id);
        if (lb && fingerprint(lb) !== state.books[id]) { delete state.books[id]; continue; }  // edited here: send it back up
        if (lb && !removes.includes(id)) removes.push(id);
        delete state.books[id];
      }
    }
    saveState();
    if (upserts.length || removes.length) hooks.applyBooks({ upserts, removes });
    if (ready) schedule();
    if (ready) publishShelf();
  }

  function settingsNow() { return plain(hooks.settings()); }
  function onSettings(snap) {
    if (leaving) return;
    if (snap.metadata.hasPendingWrites) return;
    const remote = snap.exists() ? (snap.data().settings || null) : null;
    if (!remote) {
      // a new device sees nothing until the server answers; don't push defaults over a real library
      if (snap.metadata.fromCache && state.settings === null) return;
      settingsSeen = true;
      if (ready) schedule();
      return;
    }
    settingsSeen = true;
    const rfp = fingerprint(remote);
    if (rfp === state.settings) return;
    const lfp = fingerprint(settingsNow());
    if (rfp === lfp) { state.settings = rfp; saveState(); return; }
    const changedHere = state.settings !== null && lfp !== state.settings;
    if (changedHere) { if (ready) schedule(); return; }
    state.settings = rfp;
    saveState();
    hooks.applySettings(remote);
  }

  let timer = null;
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(flush, 700);
    publishShelf();
  }
  function flush() {
    clearTimeout(timer);
    if (!user || !fb || !ready || leaving) return;
    const { F, db } = fb;
    // books
    const ops = [];
    const here = new Set();
    for (const b of hooks.books()) {
      if (!b || !b.id || !/^[A-Za-z0-9_-]{1,120}$/.test(b.id)) continue;
      here.add(b.id);
      const fp = fingerprint(b);
      if (state.books[b.id] !== fp) ops.push({ id: b.id, put: b, fp, prev: state.books[b.id] });
    }
    const gone = Object.keys(state.books).filter(id => !here.has(id));
    // This device's copy is empty but the cloud has books: that's a wiped or unreadable copy here, not
    // a reader who deleted their whole library one book at a time. Don't pass the wipe on.
    if (here.size === 0 && gone.length > 3) {
      if (!stuck.has('wipe')) reportError({ msg: `sync: held back deleting ${gone.length} books (empty library on this device)`, where: 'sync' });
      stuck.set('wipe', 'held');
    } else {
      stuck.delete('wipe');
      for (const id of gone) ops.push({ id, prev: state.books[id] });
    }
    const toDoc = (b) => {
      const data = plain(b); delete data.id;
      if (typeof data.title !== 'string') data.title = String(data.title ?? '');
      if (data.title.length > 500) data.title = data.title.slice(0, 500);   // (the cloud's limit)
      return data;
    };
    const commit = (chunk) => {
      const batch = F.writeBatch(db);
      chunk.forEach(op => {
        if (op.put) { batch.set(bookDoc(op.id), toDoc(op.put)); state.books[op.id] = op.fp; }
        else { batch.delete(bookDoc(op.id)); delete state.books[op.id]; }
      });
      batch.commit().then(() => chunk.forEach(op => syncOk(op.id))).catch(err => {
        // the cloud said no: mark these as unsent again so nothing is lost here
        console.warn('Tomestead: couldn’t save to the cloud', err);
        chunk.forEach(op => { if (op.put) { if (state.books[op.id] === op.fp) delete state.books[op.id]; } else if (op.prev !== undefined) state.books[op.id] = op.prev; });
        saveState();
        // one book the cloud won't take mustn't hold up the rest: send them one at a time
        if (chunk.length > 1 && !leaving) chunk.forEach(op => commit([op]));
        else chunk.forEach(op => syncTrouble(op.id, err, 'saving a book'));
      });
    };
    for (let i = 0; i < ops.length; i += 400) commit(ops.slice(i, i + 400));
    // settings (goals, trophies, look)
    if (settingsSeen) {
      const s = settingsNow();
      const fp = fingerprint(s);
      if (fp !== state.settings) {
        const prev = state.settings;
        state.settings = fp;
        F.setDoc(userDoc(), { settings: s, updatedAt: F.serverTimestamp() }).then(() => syncOk('settings')).catch(err => {
          console.warn('Tomestead: couldn’t save settings to the cloud', err);
          if (state.settings === fp) state.settings = prev;
          saveState();
          syncTrouble('settings', err, 'saving settings');
        });
      }
    }
    saveState();
  }

  // ---------- cover photos ----------
  async function uploadCover(bookId, blob) {
    if (!user || !fb) return null;
    const { S, storage } = fb;
    const path = `covers/${user.uid}/${bookId}-${Date.now().toString(36)}.jpg`;
    const r = S.ref(storage, path);
    await S.uploadBytes(r, blob, { contentType: 'image/jpeg', cacheControl: 'public, max-age=31536000' });
    return { path, url: await S.getDownloadURL(r) };
  }
  function removeCover(path) {
    if (!user || !fb || !path || !String(path).startsWith(`covers/${user.uid}/`)) return;
    fb.S.deleteObject(fb.S.ref(fb.storage, path)).catch(() => {});
  }


  // ---------- households ----------
  // A household is a private family group: its own family room (each member's shelves) and its own
  // family paintings. households/<id> { name, owner, members: [uid], names: { uid: name } }, with
  // shelves/ and paintings/ inside it; only members can read any of it (see the rules). People join
  // with a one-time invite code (householdInvites/<code>), made by any member and good for 14 days.
  // The readers marked family: true on the old guest list are moved into the 'founders' household.
  const HH_KEY = 'tomestead.household' + (uid ? ':' + uid : '');
  let household = (() => { try { const h = JSON.parse(ls.get(HH_KEY)); return h && h.id ? h : null; } catch { return null; } })();
  family = !!household;
  const FOUNDERS = 'founders';
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // no 0/O, 1/I: easy to read out
  function keepHousehold(h) {
    household = h ? { id: h.id, name: String(h.name || 'Our family').slice(0, 40), owner: h.owner || '', members: Array.isArray(h.members) ? h.members.slice(0, 12) : [], names: h.names || {} } : null;
    family = !!household;
    if (household) ls.set(HH_KEY, JSON.stringify(household)); else ls.del(HH_KEY);
    window.dispatchEvent(new Event('tomestead:household'));
  }
  const hhDoc = (id) => fb.F.doc(fb.db, 'households', id || household.id);
  async function loadHousehold() {
    if (!user || !fb) return household;
    const { F } = fb;
    try {
      const snap = await F.getDocs(F.query(F.collection(fb.db, 'households'), F.where('members', 'array-contains', user.uid), F.limit(1)));
      if (!snap.empty) { const d = snap.docs[0]; keepHousehold({ id: d.id, ...d.data() }); return household; }
      // not in one yet: the old family list moves into the founders household
      if (legacyFamily) { await joinFounders(); return household; }
      keepHousehold(null);
    } catch (e) { console.warn('Tomestead: household not loaded', e); }
    return household;
  }
  async function joinFounders() {
    const { F } = fb, ref = hhDoc(FOUNDERS);
    const snap = await F.getDoc(ref).catch(() => null);
    const name = myName();
    if (snap && snap.exists()) {
      await F.updateDoc(ref, { members: F.arrayUnion(user.uid), [`names.${user.uid}`]: name });
    } else {
      await F.setDoc(ref, { name: 'Our family', owner: user.uid, members: [user.uid], names: { [user.uid]: name }, at: F.serverTimestamp() });
    }
    const after = await F.getDoc(ref);
    keepHousehold({ id: FOUNDERS, ...after.data() });
    // the family paintings come along (once): copied from the old shared list
    try {
      const have = await F.getDocs(F.collection(fb.db, 'households', FOUNDERS, 'paintings'));
      if (have.empty) {
        const old = await F.getDocs(F.collection(fb.db, 'familyPaintings'));
        for (const d of old.docs) await F.setDoc(F.doc(fb.db, 'households', FOUNDERS, 'paintings', d.id), d.data());
      }
    } catch (e) { console.warn('Tomestead: family paintings not moved', e); }
  }
  async function createHousehold(name) {
    if (!user || !fb) throw new Error('signed-out');
    if (household) throw Object.assign(new Error('You’re already in a household.'), { code: 'tomestead/in-household' });
    const { F } = fb, ref = F.doc(F.collection(fb.db, 'households'));
    const nm = String(name || '').trim().slice(0, 40) || 'Our family';
    await F.setDoc(ref, { name: nm, owner: user.uid, members: [user.uid], names: { [user.uid]: myName() }, at: F.serverTimestamp() });
    keepHousehold({ id: ref.id, name: nm, owner: user.uid, members: [user.uid], names: { [user.uid]: myName() } });
    publishShelf(true); loadFamily(); loadFamilyShelves();
    return household;
  }
  async function inviteCode() {
    if (!user || !fb || !household) throw new Error('no-household');
    const { F } = fb;
    for (let tries = 0; tries < 4; tries++) {
      const bytes = crypto.getRandomValues(new Uint8Array(8));
      const code = Array.from(bytes, (b) => CODE_CHARS[b % CODE_CHARS.length]).join('');
      const ref = F.doc(fb.db, 'householdInvites', code);
      try {
        await F.setDoc(ref, { hid: household.id, by: user.uid, name: household.name, at: F.serverTimestamp(), until: F.Timestamp.fromMillis(Date.now() + 14 * 86400000) });
        return code;
      } catch (e) { if (!(e && e.code === 'permission-denied')) throw e; }   // (taken: try another)
    }
    throw new Error('Couldn’t make an invite just now. Please try again.');
  }
  // what an invite is for, before joining (so the person sees the household's name)
  async function lookInvite(code) {
    if (!user || !fb) throw new Error('signed-out');
    const c = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const snap = await fb.F.getDoc(fb.F.doc(fb.db, 'householdInvites', c));
    if (!snap.exists()) return null;
    const x = snap.data() || {};
    if (x.until && x.until.toMillis && x.until.toMillis() < Date.now()) return { expired: true };
    return { code: c, hid: x.hid, name: String(x.name || 'a household').slice(0, 40) };
  }
  async function joinHousehold(code) {
    const inv = await lookInvite(code);
    if (!inv) throw Object.assign(new Error('That invite code wasn’t found. Check it and try again.'), { code: 'tomestead/no-invite' });
    if (inv.expired) throw Object.assign(new Error('That invite has expired. Ask for a new one.'), { code: 'tomestead/expired' });
    if (household && household.id === inv.hid) return household;
    if (household) await leaveHousehold();
    const { F } = fb;
    await F.updateDoc(hhDoc(inv.hid), { members: F.arrayUnion(user.uid), [`names.${user.uid}`]: myName(), joinCode: inv.code });
    const snap = await F.getDoc(hhDoc(inv.hid));
    keepHousehold({ id: inv.hid, ...snap.data() });
    shelfSent = null; publishShelf(true); loadFamily(); loadFamilyShelves();
    return household;
  }
  // leave (or, for the owner, remove someone); the last one out closes the household
  async function leaveHousehold() {
    if (!user || !fb || !household) return;
    const { F } = fb, h = household, me = user.uid;
    await F.deleteDoc(F.doc(fb.db, 'households', h.id, 'shelves', me)).catch(() => {});
    const rest = h.members.filter((m) => m !== me);
    if (!rest.length) {
      // the last one: take down this household's paintings, then the household
      try {
        const ps = await F.getDocs(F.collection(fb.db, 'households', h.id, 'paintings'));
        for (const d of ps.docs) { const x = d.data() || {}; await F.deleteDoc(d.ref).catch(() => {}); if (x.path && String(x.path).startsWith(`households/${h.id}/`)) fb.S.deleteObject(fb.S.ref(fb.storage, x.path)).catch(() => {}); }
      } catch {}
      await F.deleteDoc(hhDoc(h.id)).catch(() => {});
    } else {
      const upd = { members: F.arrayRemove(me), [`names.${me}`]: F.deleteField() };
      if (h.owner === me) upd.owner = rest[0];   // someone else looks after it now
      await F.updateDoc(hhDoc(h.id), upd);
    }
    keepHousehold(null);
    famShelves = []; ls.del(SHELF_KEY); keepFamily([]);
    window.dispatchEvent(new Event('tomestead:familyshelves'));
  }
  async function removeMember(who) {
    if (!user || !fb || !household || household.owner !== user.uid || who === user.uid) throw new Error('not-allowed');
    const { F } = fb;
    await F.deleteDoc(F.doc(fb.db, 'households', household.id, 'shelves', who)).catch(() => {});
    await F.updateDoc(hhDoc(), { members: F.arrayRemove(who), [`names.${who}`]: F.deleteField() });
    const snap = await F.getDoc(hhDoc());
    keepHousehold({ id: household.id, ...snap.data() });
    loadFamilyShelves();
  }
  async function renameHousehold(name) {
    if (!user || !fb || !household) return;
    const nm = String(name || '').trim().slice(0, 40); if (!nm) return;
    await fb.F.updateDoc(hhDoc(), { name: nm });
    keepHousehold({ ...household, name: nm });
  }

  // ---------- family paintings ----------
  // Pictures for the reading room's frames, shared only between readers whose guest-list entry
  // (invites/<email>) has family: true. Files in Storage under family/, listed in the Firestore
  // collection familyPaintings; both are closed to everyone else (see the rules). The list is kept
  // on this device too, so the room can hang them straight away.
  // A painting can also ship with the app sealed (AES-GCM, src = its file in the app), with the key
  // kept in its familyPaintings document, so only family accounts can open it. Unsealed here, in memory.
  const FAM_KEY = 'tomestead.family' + (uid ? ':' + uid : '');
  let famList = (() => { try { const a = JSON.parse(ls.get(FAM_KEY)); return Array.isArray(a) ? a.map((x) => (x.src ? { ...x, url: null } : x)) : []; } catch { return []; } })();
  const unsealed = new Map();   // src → object URL
  async function unseal(p) {
    if (unsealed.has(p.src)) return unsealed.get(p.src);
    const res = await fetch(p.src, { cache: 'force-cache' });
    if (!res.ok) throw new Error('sealed painting ' + res.status);
    const buf = new Uint8Array(await res.arrayBuffer());
    const raw = Uint8Array.from(atob(p.key), (c) => c.charCodeAt(0));
    const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, key, buf.slice(12));
    const url = URL.createObjectURL(new Blob([plain], { type: 'image/jpeg' }));
    unsealed.set(p.src, url);
    return url;
  }
  async function unsealAll() {
    let changed = false;
    for (const p of famList) {
      if (!p.src || !p.key || p.url) continue;
      try { p.url = await unseal(p); changed = true; } catch (e) { console.warn('Tomestead: family painting not opened', e); }
    }
    if (changed) window.dispatchEvent(new Event('tomestead:family'));
  }
  setTimeout(unsealAll, 0);
  function keepFamily(list) {
    famList = list.map((x) => (x.src && unsealed.has(x.src) ? { ...x, url: unsealed.get(x.src) } : x));
    const save = famList.map((x) => (x.src ? { ...x, url: null } : x));
    if (save.length) ls.set(FAM_KEY, JSON.stringify(save)); else ls.del(FAM_KEY);
    window.dispatchEvent(new Event('tomestead:family'));
    unsealAll();
  }
  async function loadFamily() {
    if (!user || !fb) return famList;
    if (!family) { if (famList.length) keepFamily([]); return famList; }
    try {
      const { F } = fb;
      const snap = await F.getDocs(F.collection(fb.db, 'households', household.id, 'paintings'));
      keepFamily(snap.docs.map((d) => {
        const x = d.data() || {};
        const sealed = typeof x.src === 'string' && /^[\w/.-]+\.bin$/.test(x.src) && typeof x.key === 'string';
        return { id: d.id, name: String(x.name || 'Family painting').slice(0, 60), url: sealed ? null : x.url, src: sealed ? x.src : undefined, key: sealed ? x.key : undefined,
          path: typeof x.path === 'string' ? x.path : '', by: x.by || '', at: x.at && x.at.toMillis ? x.at.toMillis() : Date.now() };
      }).filter((x) => x.src || (typeof x.url === 'string' && x.url.startsWith('https://'))).sort((a, b) => a.at - b.at));
    } catch (e) {
      if (e && e.code === 'permission-denied') keepFamily([]);   // not (or no longer) family
      else console.warn('Tomestead: family paintings not loaded', e);
    }
    return famList;
  }
  async function addFamilyPainting(name, blob) {
    if (!user || !fb || !family) throw new Error('not-family');
    const { F, S } = fb;
    const ref = F.doc(F.collection(fb.db, 'households', household.id, 'paintings'));
    const path = `households/${household.id}/${ref.id}.jpg`;
    const r = S.ref(fb.storage, path);
    await S.uploadBytes(r, blob, { contentType: 'image/jpeg', cacheControl: 'private, max-age=31536000', customMetadata: { by: user.uid } });
    const url = await S.getDownloadURL(r);
    await F.setDoc(ref, { name: String(name).slice(0, 60), url, path, by: user.uid, at: F.serverTimestamp() });
    keepFamily([...famList, { id: ref.id, name: String(name).slice(0, 60), url, path, by: user.uid, at: Date.now() }]);
    return ref.id;
  }
  async function removeFamilyPainting(id) {
    const p = famList.find((x) => x.id === id);
    if (!user || !fb || !p || p.by !== user.uid) throw new Error('not-yours');
    const { F, S } = fb;
    await F.deleteDoc(F.doc(fb.db, 'households', household.id, 'paintings', id));
    if (p.path) S.deleteObject(S.ref(fb.storage, p.path)).catch(() => {});
    keepFamily(famList.filter((x) => x.id !== id));
  }

  // ---------- family shelves (the reading room's family room) ----------
  // Each family reader publishes a small summary of their shelves to familyShelves/<uid>: titles,
  // authors, stars, status, spine colour, pages and the Open Library key for a cover. Never reviews,
  // notes, quotes or reading logs. Only family accounts can read them (see the rules); anyone can
  // turn theirs off in Customize → Room, which removes it.
  const SHELF_KEY = 'tomestead.famshelves' + (uid ? ':' + uid : '');
  let famShelves = (() => { try { const a = JSON.parse(ls.get(SHELF_KEY)); return Array.isArray(a) ? a : []; } catch { return []; } })();
  let shelfSent = null, shelfTimer = null;
  function myName() {
    const f = (hooks.family && hooks.family()) || {};
    if (f.name) return f.name;
    const dn = user && user.displayName ? String(user.displayName).trim().split(/\s+/)[0] : '';
    return dn || (user && user.email ? user.email.split('@')[0] : 'Me');
  }
  function shelfSummary() {
    const show = hooks.showcase ? hooks.showcase() : [];
    const list = (hooks.books() || []).filter((b) => b && b.title).slice(0, 1200).map((b) => {
      const o = { t: String(b.title).slice(0, 140), a: String(b.author || '').slice(0, 80), s: ['read', 'reading', 'want', 'dnf'].includes(b.status) ? b.status : 'read' };
      if (Number(b.rating) > 0) o.r = Math.round(Number(b.rating) * 2) / 2;
      if (b.color) o.c = String(b.color).slice(0, 9);
      if (Number(b.pages) > 0) o.p = Math.min(5000, Math.round(Number(b.pages)));
      if (b.format === 'audio' && Number(b.hours) > 0) o.h = Math.round(Number(b.hours));
      const ol = b.olKey || (b.art && b.art.olKey);
      if (ol && /^\/works\/OL\w+$/.test(ol)) o.k = ol;
      const cid = b.art && Array.isArray(b.art.ids) ? b.art.ids[b.art.i || 0] : null;
      if (typeof cid === 'number' && cid > 0) o.cv = cid;
      else if (typeof cid === 'string' && /^https:\/\//.test(cid)) o.cv = cid.slice(0, 400);
      else if (b.art && b.art.status === 'upload' && typeof b.art.url === 'string' && /^https:\/\/firebasestorage/.test(b.art.url)) o.cv = b.art.url.slice(0, 400);
      const rank = show.indexOf(b.id);
      if (rank >= 0) o.x = rank + 1;
      const fin = [b.finished, ...(b.rereads || [])].filter(Boolean).sort().pop();
      if (fin) o.f = String(fin).slice(0, 10);
      if (b.addedAt) o.d = Number(b.addedAt) || 0;
      return o;
    });
    return list;
  }
  function publishShelf(now) {
    clearTimeout(shelfTimer);
    if (!now) { shelfTimer = setTimeout(() => publishShelf(true), 6000); return; }
    if (!user || !fb || !family || !ready || leaving) return;
    const { F } = fb;
    const f = (hooks.family && hooks.family()) || {};
    const ref = F.doc(fb.db, 'households', household.id, 'shelves', user.uid);
    if (f.share === false) {
      if (shelfSent !== 'off') { shelfSent = 'off'; F.deleteDoc(ref).catch(() => { shelfSent = null; }); }
      return;
    }
    const books = shelfSummary(), name = myName();
    const fp = fingerprint({ name, books });
    if (fp === shelfSent) return;
    shelfSent = fp;
    F.setDoc(ref, { name, books, sig: fp, at: F.serverTimestamp() }).catch((e) => { shelfSent = null; console.warn('Tomestead: family shelf not shared', e); });
  }
  async function loadFamilyShelves() {
    if (!user || !fb) return famShelves;
    if (!family) { if (famShelves.length) { famShelves = []; ls.del(SHELF_KEY); window.dispatchEvent(new Event('tomestead:familyshelves')); } return famShelves; }
    try {
      const { F } = fb;
      const snap = await F.getDocs(F.collection(fb.db, 'households', household.id, 'shelves'));
      famShelves = snap.docs.filter((d) => d.id !== user.uid).map((d) => {
        const x = d.data() || {};
        return { uid: d.id, name: String(x.name || 'Family').slice(0, 40), sig: String(x.sig || ''), at: x.at && x.at.toMillis ? x.at.toMillis() : 0,
          books: Array.isArray(x.books) ? x.books.filter((b) => b && typeof b.t === 'string').slice(0, 1200) : [] };
      }).filter((x) => x.books.length).sort((a, b) => a.name.localeCompare(b.name));
      try { ls.set(SHELF_KEY, JSON.stringify(famShelves)); } catch { /* too big for this device: kept in memory */ }
      window.dispatchEvent(new Event('tomestead:familyshelves'));
    } catch (e) {
      if (e && e.code === 'permission-denied') { famShelves = []; ls.del(SHELF_KEY); }
      else console.warn('Tomestead: family shelves not loaded', e);
    }
    return famShelves;
  }

  // ---------- the shared book catalog ----------
  // Every book any reader finds by ISBN (from Open Library, Google Books or Hardcover), and any cover
  // a reader photographs, is kept in catalog/<isbn> so the next reader who scans it gets it at once.
  // ISBNs that no source knows are noted in misses/ (read them in the Firebase console).
  const catCache = new Map();
  const clip = (v, n) => String(v || '').slice(0, n);
  async function catalogGet(isbn) {
    if (!user || !fb || !/^(\d{9}[\dX]|\d{13})$/.test(isbn)) return null;
    if (catCache.has(isbn)) return catCache.get(isbn);
    const { F } = fb;
    const snap = await F.getDoc(F.doc(fb.db, 'catalog', isbn));
    const x = snap.exists() ? snap.data() : null;
    const out = x && x.title ? { olKey: x.olKey || null, title: x.title, author: x.author || '', year: x.year || null, pages: x.pages || null, cover: x.cover || null,
      subjects: Array.isArray(x.subjects) ? x.subjects : [], about: x.about || '', src: x.src || 'Tomestead', isbn } : null;
    catCache.set(isbn, out);
    return out;
  }
  async function catalogPut(isbn, b, had) {
    if (!user || !fb || !b || !b.title || !/^(\d{9}[\dX]|\d{13})$/.test(isbn)) return;
    const cover = (typeof b.cover === 'number' && b.cover > 0) || (typeof b.cover === 'string' && /^https:\/\//.test(b.cover)) ? b.cover : null;
    const prev = catCache.get(isbn);
    if (had && prev && (prev.cover || !cover)) return;               // nothing new to add
    const { F } = fb;
    const data = { title: clip(b.title, 300), author: clip(b.author, 200), year: Number(b.year) || null, pages: Number(b.pages) || null, cover: typeof cover === 'string' ? clip(cover, 600) : cover,
      olKey: b.olKey ? clip(b.olKey, 60) : null, subjects: (b.subjects || []).slice(0, 12).map((x) => clip(x, 60)), about: clip(b.about, 1500), src: clip(b.src || b.coverSrc || 'Open Library', 40), by: user.uid, at: F.serverTimestamp() };
    await F.setDoc(F.doc(fb.db, 'catalog', isbn), data, { merge: true });
    catCache.set(isbn, Object.assign({}, prev || {}, data, { isbn }));
  }
  const missed = new Set();
  async function noteMiss(isbn, title) {
    if (!user || !fb || missed.has(isbn)) return;
    missed.add(isbn);
    const { F } = fb;
    await F.addDoc(F.collection(fb.db, 'misses'), { isbn: clip(isbn, 13), title: clip(title, 200), uid: user.uid, at: F.serverTimestamp() });
  }
  // a reader's own cover photo, shared through the catalog for that ISBN (if the catalog has none)
  async function shareCover(isbn, blob, title, author) {
    if (!user || !fb || !blob || !/^(\d{9}[\dX]|\d{13})$/.test(isbn)) return null;
    const have = await catalogGet(isbn).catch(() => null);
    if (have && have.cover) return null;
    const { S } = fb;
    const r = S.ref(fb.storage, `catalog/${isbn}.jpg`);
    await S.uploadBytes(r, blob, { contentType: 'image/jpeg', cacheControl: 'public, max-age=31536000', customMetadata: { by: user.uid } });
    const url = await S.getDownloadURL(r);
    await catalogPut(isbn, Object.assign({}, have || { title, author }, { cover: url, src: 'A Tomestead reader' }), false);
    return url;
  }
  // Hardcover's catalog, through the small Firebase function in functions/ (its token stays there).
  // If the function isn't deployed, this quietly stays off for the rest of the visit.
  let hcOff = false;
  async function hardcover(q) {
    if (!user || hcOff) return null;
    const cfg = window.TOMESTEAD_FIREBASE || {};
    const url = `https://us-central1-${cfg.projectId}.cloudfunctions.net/hardcover?${new URLSearchParams(q)}`;
    let r;
    // (a slow or cold lookup gives up after 8 s, so adding a book never waits on it)
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const t = ctl && setTimeout(() => ctl.abort(), 8000);
    try { r = await fetch(url, { headers: { Authorization: 'Bearer ' + (await user.getIdToken()) }, signal: ctl ? ctl.signal : undefined }); }
    catch (e) { if (!(e && e.name === 'AbortError')) hcOff = true; return null; }
    finally { clearTimeout(t); }
    if (r.status === 403 || r.status === 404 || r.status >= 500) { hcOff = true; return null; }   // (403: not open to this account)
    if (!r.ok) return null;
    const j = await r.json().catch(() => null);
    return j && j.book && j.book.title ? Object.assign(j.book, { src: 'Hardcover' }) : null;
  }

  // ---------- feedback and error reports (for the person running Tomestead) ----------
  // Saved to the 'feedback' and 'errors' collections; readable only in the Firebase console.
  // Anything that can't be sent yet waits on this device and goes with the next sign-in.
  const NOTES_KEY = 'tomestead.notes.pending';
  const pendingNotes = () => { try { const a = JSON.parse(ls.get(NOTES_KEY)); return Array.isArray(a) ? a : []; } catch { return []; } };
  const keepNotes = (a) => (a.length ? ls.set(NOTES_KEY, JSON.stringify(a.slice(-30))) : ls.del(NOTES_KEY));
  async function sendNote(kind, data) {
    if (!user || !fb || leaving) return false;
    const { F } = fb;
    await F.addDoc(F.collection(fb.db, kind), { ...plain({ ...data, uid: user.uid, email: user.email || '' }), at: F.serverTimestamp() });
    return true;
  }
  async function flushNotes() {
    const left = [];
    for (const n of pendingNotes()) {
      try { if (!(await sendNote(n.kind, n.data))) left.push(n); }
      catch (e) { if (!(e && e.code === 'permission-denied' && n.kind === 'errors')) left.push(n); }
    }
    keepNotes(left);
  }
  // true when it reached the cloud; false when it's waiting on this device
  async function feedback(data) {
    try { if (ready && (await sendNote('feedback', data))) return true; }
    catch (e) { console.warn('Tomestead: feedback not sent yet', e); }
    keepNotes([...pendingNotes(), { kind: 'feedback', data }]);
    return false;
  }
  let errorsSent = 0;
  const errorsSeen = new Set();
  function reportError(data) {
    if (!enabled || guest || errorsSent >= 8 || errorsSeen.has(data.msg)) return;
    errorsSeen.add(data.msg); errorsSent++;
    if (ready) sendNote('errors', data).catch(() => {});
    else keepNotes([...pendingNotes(), { kind: 'errors', data }]);
  }

  window.TomesteadSync = {
    feedback,
    reportError,
    pendingFeedback: () => pendingNotes().filter(n => n.kind === 'feedback').length,
    enabled: enabled && !guest,
    guest, leaveGuest,
    guestBooks: () => ls.get(GUEST_USED) === '1',
    forgetGuest: () => { ls.del(GUEST_USED); ls.del(GUEST_KEY); },
    uid,
    suffix: uid ? ':' + uid : '',
    gated: enabled && !uid && !guest,
    start,
    push: () => { if (ready) schedule(); },
    isReady: () => ready,
    signedIn: () => !!user,
    isAdmin: () => !!(user && admin),
    // when this device last saw its changes safely in the account (and whether any are still waiting)
    syncStatus: () => { let t = 0; try { t = Number(localStorage.getItem(SYNCED_KEY + (uid ? ':' + uid : ''))) || 0; } catch {} return { at: t, waiting: stuck.size, signedIn: !!user }; },
    // the last few days of error reports and feedback (admin only)
    reports: async (days = 7) => {
      if (!user || !admin) return null;
      const { F, db } = fb, since = F.Timestamp.fromMillis(Date.now() - days * 86400000);
      const get = async (kind) => (await F.getDocs(F.query(F.collection(db, kind), F.where('at', '>=', since), F.orderBy('at', 'desc'), F.limit(500))))
        .docs.map((d) => ({ id: d.id, ...d.data(), at: d.data().at && d.data().at.toMillis ? d.data().at.toMillis() : 0 }));
      const [errors, feedback] = await Promise.all([get('errors'), get('feedback')]);
      return { errors, feedback };
    },
    email: () => (user && user.email) || '',
    signOut,
    deleteAccount,
    usesPassword,
    uploadCover,
    removeCover,
    isFamily: () => !!user && family,
    household: () => (user && household ? { ...household, me: user.uid, ownerUid: household.owner, owner: household.owner === user.uid } : null),
    createHousehold, inviteCode, lookInvite, joinHousehold, leaveHousehold, removeMember, renameHousehold,
    familyPaintings: () => famList,
    familyShelves: () => famShelves,
    loadFamilyShelves,
    publishShelf: (now) => publishShelf(now),
    displayName: () => (user ? myName() : ''),
    catalogGet, catalogPut, noteMiss, shareCover, hardcover,
    addFamilyPainting,
    removeFamilyPainting,
    myUid: () => (user && user.uid) || uid || '',
  };
})();
