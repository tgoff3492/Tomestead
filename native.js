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
  async function googleIdToken() {
    const cfg = iosCfg();
    if (!cfg.googleClientId) throw Object.assign(new Error('Google sign-in isn’t set up in the app yet.'), { code: 'tomestead/no-google' });
    if (!started) {
      const google = { iOSClientId: cfg.googleClientId, mode: 'online' };
      if (cfg.googleWebClientId) google.iOSServerClientId = cfg.googleWebClientId;
      started = SocialLogin.initialize({ google }).catch((e) => { started = null; throw e; });
    }
    await started;
    const res = await SocialLogin.login({ provider: 'google', options: { scopes: ['email', 'profile'] } });
    const token = res && res.result && res.result.idToken;
    if (!token) throw Object.assign(new Error('Google didn’t send a sign-in token. Please try again.'), { code: 'tomestead/no-token' });
    return token;
  }

  window.TomesteadNative = { on, saveFile, googleReady, googleIdToken };
})();
