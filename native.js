/* Tomestead in the iOS app (Capacitor). Only the app's own copy of index.html loads this file
   (scripts/build-www.mjs adds it), so the website on GitHub Pages never runs it.

   window.TomesteadNative:
     on                       true inside the iOS app
     saveFile(blob, name)     hands a file (backup, spreadsheet, picture) to the iPhone's share sheet,
                              where "Save to Files", Messages, Mail and "Save Image" live
     googleReady()            true when an iOS Google client ID is set in firebase-config.js
     googleIdToken()          native Google sign-in; resolves with the ID token for Firebase */
(() => {
  'use strict';
  const C = window.Capacitor;
  const on = !!(C && typeof C.isNativePlatform === 'function' && C.isNativePlatform());
  if (!on) { window.TomesteadNative = { on: false }; return; }
  document.documentElement.classList.add('native-app');

  const plugin = (name) => (C.registerPlugin ? C.registerPlugin(name) : (C.Plugins || {})[name]);
  const Filesystem = plugin('Filesystem');
  const Share = plugin('Share');
  const SocialLogin = plugin('SocialLogin');

  const toBase64 = (blob) => new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1] || '');
    r.onerror = () => rej(r.error);
    r.readAsDataURL(blob);
  });

  async function saveFile(blob, name, title) {
    const data = await toBase64(blob);
    const safe = String(name).replace(/[^\w.\-]+/g, '-');
    const { uri } = await Filesystem.writeFile({ path: safe, data, directory: 'CACHE' });
    try {
      await Share.share({ title: title || 'Tomestead', files: [uri] });
      return true;
    } catch (e) {
      // closing the share sheet without picking anything isn't an error
      if (/cancel/i.test(String(e && (e.message || e.errorMessage || e)))) return false;
      throw e;
    }
  }

  const iosCfg = () => window.TOMESTEAD_IOS || {};
  const googleReady = () => !!iosCfg().googleClientId;
  let started = null;
  // one start-up for both sign-ins: Apple always, Google when its client ID is set
  function startSocial() {
    if (!started) {
      const cfg = iosCfg(), opts = { apple: {} };
      if (cfg.googleClientId) {
        opts.google = { iOSClientId: cfg.googleClientId, mode: 'online' };
        if (cfg.googleWebClientId) opts.google.iOSServerClientId = cfg.googleWebClientId;
      }
      started = SocialLogin.initialize(opts).catch((e) => { started = null; throw e; });
    }
    return started;
  }
  async function googleIdToken() {
    const cfg = iosCfg();
    if (!cfg.googleClientId) throw Object.assign(new Error('Google sign-in isn’t set up in the app yet.'), { code: 'tomestead/no-google' });
    await startSocial();
    const res = await SocialLogin.login({ provider: 'google', options: { scopes: ['email', 'profile'] } });
    const token = res && res.result && res.result.idToken;
    if (!token) throw Object.assign(new Error('Google didn’t send a sign-in token. Please try again.'), { code: 'tomestead/no-token' });
    return token;
  }

  // Sign in with Apple (the iPhone's own sheet). Firebase checks a one-time code: Apple gets its
  // SHA-256, Firebase gets the code itself.
  async function appleCredential() {
    await startSocial();
    const raw = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, '0')).join('');
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))), (b) => b.toString(16).padStart(2, '0')).join('');
    const res = await SocialLogin.login({ provider: 'apple', options: { scopes: ['name', 'email'], nonce: hash } });
    const r = (res && res.result) || {};
    const token = r.idToken || (r.accessToken && r.accessToken.idToken);
    if (!token) throw Object.assign(new Error('Apple didn’t send a sign-in token. Please try again.'), { code: 'tomestead/no-token' });
    const p = r.profile || {};
    return { idToken: token, rawNonce: raw, code: r.authorizationCode || '', name: [p.givenName, p.familyName].filter(Boolean).join(' ') };
  }

  // ---------- Tomestead's own native plugin (ios/App/App/TomesteadKit.swift) ----------
  const Kit = plugin('TomesteadKit');
  const quiet = (p) => Promise.resolve(p).catch(() => null);
  // haptics: light | medium | heavy | soft | select | success | warning
  const haptic = (kind = 'light') => { quiet(Kit.haptic({ kind })); };
  // the iPhone's own barcode scanner (VisionKit); resolves with the code, or null when closed
  let scanOk = null;
  const canScan = async () => (scanOk !== null ? scanOk : (scanOk = !!((await quiet(Kit.canScan())) || {}).ok));
  const scan = async () => { const r = await Kit.scan(); return (r && r.code) || null; };
  const review = () => quiet(Kit.review());
  const setWidget = (data) => quiet(Kit.setWidget(data));
  const live = {
    start: (o) => quiet(Kit.liveStart(o)),
    update: (o) => quiet(Kit.liveUpdate(o)),
    end: () => quiet(Kit.liveEnd()),
  };
  // the phone's text size: scales the app's lettering with it (a little, so layouts hold)
  const applyScale = (s) => { if (s && isFinite(s)) document.documentElement.style.setProperty('--type-scale', String(Math.max(0.88, Math.min(1.4, s)))); };
  quiet(Kit.textScale()).then((r) => r && applyScale(r.scale));
  quiet(Kit.addListener('textScale', (r) => applyScale(r && r.scale)));
  // tomestead://desk (a widget, the Live Activity): go there in the room
  quiet(Kit.addListener('openUrl', (r) => {
    const place = r && r.place;
    window.dispatchEvent(new CustomEvent('tomestead:open', { detail: place }));
  }));

  // the App Store (StoreKit 2, checked on the device): Patron and the one-off pieces
  const store = {
    products: async (ids) => ((await Kit.storeProducts({ ids })) || {}).products || [],
    buy: (id, account) => Kit.storeBuy({ id, account }),
    owned: async () => ((await quiet(Kit.storeOwned())) || {}).owned || [],
    restore: async () => ((await Kit.storeRestore()) || {}).owned || [],
    manage: () => quiet(Kit.storeManage()),
    onOwned: (fn) => quiet(Kit.addListener('storeOwned', (r) => fn((r && r.owned) || []))),
  };

  // share a little text (an invite) through the share sheet
  const shareText = (text, url, title) => Share.share({ title: title || 'Tomestead', text, url }).then(() => true).catch(() => false);

  window.TomesteadNative = { on, shareText, saveFile, googleReady, googleIdToken, appleCredential, haptic, canScan, scan, review, setWidget, live, store };
})();
