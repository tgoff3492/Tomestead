# Tomestead on iPhone (TestFlight)

The iOS app is the same Tomestead, packaged with [Capacitor](https://capacitorjs.com) so it installs from TestFlight (and later the App Store). The website on GitHub Pages keeps working exactly as before.

- **Bundle ID:** `com.tomestead.tomestead`
- **How it's built:** GitHub Actions on a Mac in the cloud (`.github/workflows/ios-testflight.yml`). No Xcode needed on your computer.
- **What's in the app:** a copy of the web app (`scripts/build-www.mjs` → `www/` → `ios/App/App/public`), the Firebase SDK bundled inside (so it starts without a connection), and `native.js` for the iPhone-specific parts:
  - Google sign-in uses the native Google sheet (web pop-ups don't work inside apps). Until an iOS client ID is set (step 6), the app offers email sign-in only.
  - Backups, the spreadsheet and share pictures open the iPhone share sheet (Save to Files, Save Image, Messages…) instead of downloading.
  - No service worker and no "add to home screen" tip.

## One-time setup (about 20 minutes)

1. **Register the bundle ID.** [developer.apple.com](https://developer.apple.com/account/resources/identifiers/list) → Certificates, IDs & Profiles → Identifiers → **+** → App IDs → App → Description `Tomestead`, Bundle ID **Explicit** `com.tomestead.tomestead` → Continue → Register.
2. **Create the app record.** [App Store Connect](https://appstoreconnect.apple.com/apps) → Apps → **+** → New App → iOS, Name `Tomestead: Reading Room` (plain `Tomestead` is already taken on the App Store; this is only the store listing, and the home screen still says Tomestead), Primary language English (U.S.), Bundle ID `com.tomestead.tomestead`, SKU `TOMESTEAD001`, Full access.
3. **Make an App Store Connect API key** (this lets GitHub sign and upload builds). App Store Connect → Users and Access → Integrations → App Store Connect API → Team Keys → **+** → name `GitHub TestFlight`, access **Admin** → Generate. Note the **Issuer ID** (top of the page) and the **Key ID**, then **Download API Key** (the `.p8` file; Apple lets you download it only once).
4. **Find your Team ID.** developer.apple.com → Account → Membership details → Team ID (10 characters).
5. **Add four GitHub secrets.** github.com/tgoff3492/Tomestead → Settings → Secrets and variables → Actions → New repository secret:
   | Name | Value |
   |---|---|
   | `APPLE_TEAM_ID` | Team ID from step 4 |
   | `ASC_KEY_ID` | Key ID from step 3 |
   | `ASC_ISSUER_ID` | Issuer ID from step 3 |
   | `ASC_KEY_P8` | the whole text of the `.p8` file, including the `-----BEGIN PRIVATE KEY-----` lines |

   Then delete the `.p8` from Downloads (or keep it somewhere private). Never commit it.
6. **Google sign-in in the app** (optional, since email works without it). [Firebase console](https://console.firebase.google.com/project/tomestead-b604a/settings/general) → Project settings → Your apps → **Add app** → iOS → bundle ID `com.tomestead.tomestead`, nickname `Tomestead iOS` → Register → download `GoogleService-Info.plist` (skip the remaining steps). Copy its `CLIENT_ID` value (ends in `.apps.googleusercontent.com`) into `firebase-config.js` → `TOMESTEAD_IOS.googleClientId`, or send it to Claude. It's safe to publish.
7. **Hardcover lookups from the app** (optional): the function now accepts the app's origin. Redeploy it once with `firebase deploy --only functions`. Until then the app falls back to Open Library and Google Books.

## Making a build

GitHub → **Actions** → **iOS → TestFlight** → **Run workflow** (version defaults to 1.0.0). It takes about 15–25 minutes. Apple then processes the build for another 5–30 minutes, and it shows up under App Store Connect → Tomestead → TestFlight.

Every run gets a new build number automatically. Run it again whenever you want the testers to get the latest Tomestead. Changes to the website reach the app only through a new build.

## Getting it to your people

- **Internal testers** (up to 100, no Apple review): App Store Connect → Users and Access → invite each person (role *Customer Support* is enough), then TestFlight → Internal Testing → add them. Fastest for family.
- **External testers** (up to 10,000, invite by email or public link): TestFlight → External Testing → new group → add emails. The first build goes through a short Beta App Review (usually under a day). Give Apple's reviewer a ready account so they don't have to confirm an email:
  1. create an account in the app with a reviewer email (e.g. a new Gmail) and a password, and confirm the email,
  2. add a few books to it,
  3. put those sign-in details in TestFlight → Test Information → Beta App Review Information (and, for the App Store, in the version's App Review Information).

Each tester installs the free **TestFlight** app, accepts the invite, and installs Tomestead. Their library is the same as on the website once they sign in with the same email.

## Changing the iOS project locally (optional, needs a Mac with Xcode 26)

```sh
npm install
npm run ios:sync          # copies the web app into ios/ and updates plugins
npx cap open ios          # opens Xcode; pick your team under Signing & Capabilities
```

## Before a public App Store release (not needed for TestFlight)

Done in the app: **Delete my account** (••• menu), **open sign-ups** (the guest list only marks family now), the Highland cattle painting removed, and the [privacy policy](privacy.html) and [support](support.html) pages, linked from the ••• menu.

Still to do:
- **Rules**: paste the new `firestore.rules` and `storage.rules` into the Firebase console and Publish (open sign-ups don't work until you do).
- **Sign in with Apple**: required by Apple only if the iPhone app offers Google sign-in. It doesn't while `TOMESTEAD_IOS.googleClientId` is empty, so leave that empty for launch, or add Sign in with Apple first.
- **App Store Connect**: Privacy Policy URL `https://tgoff3492.github.io/Tomestead/privacy.html`, Support URL `https://tgoff3492.github.io/Tomestead/support.html`, App Privacy answers (email address, user content, other user content such as photos, crash data and other diagnostics; all linked to the user, none used for tracking), age rating, category (Books), description, keywords.
- **Screenshots** for the 6.9″ iPhone, and ideally a crisp 1024 px icon (the current one is the 512 px icon scaled up).
- Consider a native barcode scanner and haptics, so the app feels clearly native under App Review guideline 4.2.
