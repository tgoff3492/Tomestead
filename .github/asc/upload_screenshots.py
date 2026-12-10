"""Upload store/appstore/iphone/*.png and store/appstore/ipad/*.png (in file-name order) to Tomestead's
6.9-inch iPhone and 13-inch iPad screenshot slots in App Store Connect, for the app version that's still
being prepared. The new set replaces whatever is in each slot. It never submits anything for review."""
import hashlib, json, os, sys, time, glob, urllib.request, urllib.error
import jwt  # PyJWT

API = "https://api.appstoreconnect.apple.com/v1"
BUNDLE = "com.tomestead.tomestead"
SLOTS = [("store/appstore/iphone", "APP_IPHONE_67"), ("store/appstore/ipad", "APP_IPAD_PRO_3GEN_129")]   # 6.9-inch iPhone, 13-inch iPad
LOCALE = os.environ.get("LOCALE", "en-US")
KEY = open(os.environ["ASC_KEY_PATH"]).read()

def token():
    now = int(time.time())
    return jwt.encode({"iss": os.environ["ISS"], "iat": now, "exp": now + 1100, "aud": "appstoreconnect-v1"},
                      KEY, algorithm="ES256", headers={"kid": os.environ["KID"], "typ": "JWT"})

def call(method, path, body=None):
    url = path if path.startswith("http") else API + path
    req = urllib.request.Request(url, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Authorization": "Bearer " + token(), "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req) as r:
            raw = r.read()
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        print(f"::error::{method} {path} -> {e.code}: {e.read().decode()[:1500]}")
        sys.exit(1)

app = call("GET", f"/apps?filter[bundleId]={BUNDLE}&fields[apps]=name,bundleId")["data"]
if not app: sys.exit(f"::error::No app with bundle id {BUNDLE} in this App Store Connect account")
app = app[0]; print("App:", app["attributes"]["name"], app["id"])

vers = call("GET", f"/apps/{app['id']}/appStoreVersions?filter[platform]=IOS&fields[appStoreVersions]=versionString,appStoreState&limit=20")["data"]
for v in vers: print("Version:", v["attributes"]["versionString"], v["attributes"]["appStoreState"])
editable = [v for v in vers if v["attributes"]["appStoreState"] in ("PREPARE_FOR_SUBMISSION", "DEVELOPER_REJECTED", "REJECTED", "METADATA_REJECTED")]
if not editable: sys.exit("::error::No iOS version is open for editing (Prepare for Submission), so nothing was uploaded")
ver = editable[0]; print("Using version", ver["attributes"]["versionString"])

locs = call("GET", f"/appStoreVersions/{ver['id']}/appStoreVersionLocalizations?limit=50")["data"]
print("Localizations:", [l["attributes"]["locale"] for l in locs])
loc = next((l for l in locs if l["attributes"]["locale"] == LOCALE), None) or (locs[0] if locs else None)
if not loc: sys.exit("::error::The version has no localization to hold screenshots")
print("Using localization", loc["attributes"]["locale"])

def upload(folder, DISPLAY):
    files = sorted(glob.glob(folder + "/*.png"))
    assert files, "no screenshots in " + folder
    print(f"\n{DISPLAY}: {len(files)} screenshots:", *[os.path.basename(f) for f in files], sep="\n  ")
    sets = call("GET", f"/appStoreVersionLocalizations/{loc['id']}/appScreenshotSets?limit=50")["data"]
    print("Existing slots:", [s["attributes"]["screenshotDisplayType"] for s in sets])
    sset = next((s for s in sets if s["attributes"]["screenshotDisplayType"] == DISPLAY), None)
    if sset:
        have = call("GET", f"/appScreenshotSets/{sset['id']}/appScreenshots?limit=50")["data"]
        if have:
            print("Replacing what was in the slot:", [h["attributes"].get("fileName") for h in have])
            for h in have: call("DELETE", f"/appScreenshots/{h['id']}")
    else:
        sset = call("POST", "/appScreenshotSets", {"data": {"type": "appScreenshotSets", "attributes": {"screenshotDisplayType": DISPLAY},
                "relationships": {"appStoreVersionLocalization": {"data": {"type": "appStoreVersionLocalizations", "id": loc["id"]}}}}})["data"]
        print("Created slot", DISPLAY)

    ids = []
    for f in files:
        data = open(f, "rb").read()
        name = os.path.basename(f)
        shot = call("POST", "/appScreenshots", {"data": {"type": "appScreenshots", "attributes": {"fileName": name, "fileSize": len(data)},
                "relationships": {"appScreenshotSet": {"data": {"type": "appScreenshotSets", "id": sset["id"]}}}}})["data"]
        for op in shot["attributes"]["uploadOperations"]:
            part = data[op["offset"]:op["offset"] + op["length"]]
            req = urllib.request.Request(op["url"], method=op["method"], data=part, headers={h["name"]: h["value"] for h in op.get("requestHeaders", [])})
            with urllib.request.urlopen(req) as r: r.read()
        call("PATCH", f"/appScreenshots/{shot['id']}", {"data": {"type": "appScreenshots", "id": shot["id"],
                "attributes": {"uploaded": True, "sourceFileChecksum": hashlib.md5(data).hexdigest()}}})
        ids.append(shot["id"]); print("Uploaded", name)

    call("PATCH", f"/appScreenshotSets/{sset['id']}/relationships/appScreenshots", {"data": [{"type": "appScreenshots", "id": i} for i in ids]})
    print("Order set")

    for _ in range(40):
        have = call("GET", f"/appScreenshotSets/{sset['id']}/appScreenshots?limit=50")["data"]
        states = [(h["attributes"].get("fileName"), (h["attributes"].get("assetDeliveryState") or {}).get("state")) for h in have]
        if all(s in ("COMPLETE", "FAILED") for _, s in states): break
        time.sleep(10)
    ok = True
    for h in have:
        st = h["attributes"].get("assetDeliveryState") or {}
        print(f"  {h['attributes'].get('fileName')}: {st.get('state')} {st.get('errors') or ''}")
        ok = ok and st.get("state") == "COMPLETE"
    print("RESULT:", "all processed" if ok else "not all processed", f"({len(have)} in {DISPLAY}, version {ver['attributes']['versionString']}, {loc['attributes']['locale']})")
    return ok

results = [upload(f, d) for f, d in SLOTS]
sys.exit(0 if all(results) else 1)
