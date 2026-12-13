"""Upload the product page header and the search results art (store/creative/) to App Store Connect and place
them on every localization of the iOS version that's still being prepared. An existing header or search
results placement on that localization is replaced. It never submits anything for review."""
import json, os, sys, time, urllib.request, urllib.error
import jwt  # PyJWT

API = "https://api.appstoreconnect.apple.com/v1"
BUNDLE = "com.tomestead.tomestead"
ASSETS = [("store/creative/header.png", "PRODUCT_PAGE_HEADER_ASSET"), ("store/creative/search-results.png", "APP_STORE_SEARCH_RESULTS_ASSET")]
KEY = open(os.environ["ASC_KEY_PATH"]).read()

def token():
    now = int(time.time())
    return jwt.encode({"iss": os.environ["ISS"], "iat": now, "exp": now + 1100, "aud": "appstoreconnect-v1"},
                      KEY, algorithm="ES256", headers={"kid": os.environ["KID"], "typ": "JWT"})

def call(method, path, body=None, fatal=True):
    url = path if path.startswith("http") else API + path
    req = urllib.request.Request(url, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Authorization": "Bearer " + token(), "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req) as r:
            raw = r.read()
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        msg = f"{method} {path} -> {e.code}: {e.read().decode()[:2000]}"
        if fatal: print("::error::" + msg); sys.exit(1)
        print("::warning::" + msg); return None

app = call("GET", f"/apps?filter[bundleId]={BUNDLE}&fields[apps]=name,bundleId")["data"]
if not app: sys.exit(f"::error::No app with bundle id {BUNDLE}")
app = app[0]; print("App:", app["attributes"]["name"], app["id"])

vers = call("GET", f"/apps/{app['id']}/appStoreVersions?filter[platform]=IOS&fields[appStoreVersions]=versionString,appStoreState&limit=20")["data"]
editable = [v for v in vers if v["attributes"]["appStoreState"] in ("PREPARE_FOR_SUBMISSION", "DEVELOPER_REJECTED", "REJECTED", "METADATA_REJECTED")]
if not editable: sys.exit("::error::No iOS version is open for editing (Prepare for Submission)")
ver = editable[0]; print("Using version", ver["attributes"]["versionString"])
locs = call("GET", f"/appStoreVersions/{ver['id']}/appStoreVersionLocalizations?limit=50")["data"]
print("Localizations:", [l["attributes"]["locale"] for l in locs])

lib = call("GET", f"/apps/{app['id']}/assetLibrary", fatal=False)
lib_id = (lib or {}).get("data", {}).get("id") if lib else None
if not lib_id: lib_id = app["id"]; print("Asset library: falling back to the app id")
print("::notice::Asset library:", lib_id, "version", ver["attributes"]["versionString"], [l["attributes"]["locale"] for l in locs])

def upload(path):
    data = open(path, "rb").read(); name = os.path.basename(path)
    img = call("POST", "/appAssetLibraryImages", {"data": {"type": "appAssetLibraryImages",
          "attributes": {"category": "CREATIVE_ASSETS", "fileName": "tomestead-" + name, "fileSize": len(data)},
          "relationships": {"assetLibrary": {"data": {"type": "appAssetLibraries", "id": lib_id}}}}})["data"]
    for op in img["attributes"]["uploadOperations"]:
        part = data[op["offset"]:op["offset"] + op["length"]]
        req = urllib.request.Request(op["url"], method=op["method"], data=part, headers={h["name"]: h["value"] for h in op.get("requestHeaders", [])})
        with urllib.request.urlopen(req) as r: r.read()
    call("PATCH", f"/appAssetLibraryImages/{img['id']}", {"data": {"type": "appAssetLibraryImages", "id": img["id"], "attributes": {"uploaded": True}}})
    for _ in range(60):
        st = call("GET", f"/appAssetLibraryImages/{img['id']}")["data"]["attributes"]
        state = st.get("state") or (st.get("assetDeliveryState") or {}).get("state")
        if state not in ("AWAITING_UPLOAD", "UPLOAD_COMPLETE", None): break
        time.sleep(10)
    print(f"::notice::Uploaded {name}: {state} {json.dumps({k: v for k, v in st.items() if k in ('errors', 'assetDeliveryState')})}")
    return img["id"], state

ok = True
for path, kind in ASSETS:
    img_id, state = upload(path)
    if state and "FAIL" in str(state): ok = False; continue
    for loc in locs:
        have = call("GET", f"/appStoreVersionLocalizations/{loc['id']}/placements", fatal=False) or {"data": []}
        for p in have.get("data", []):
            if p["attributes"].get("placementType") == kind:
                call("DELETE", f"/appAssetLibraryPlacements/{p['id']}"); print("::notice::Removed old", kind, "on", loc["attributes"]["locale"])
        r = call("POST", "/appAssetLibraryPlacements", {"data": {"type": "appAssetLibraryPlacements", "attributes": {"placementType": kind},
                 "relationships": {"appStoreVersionLocalization": {"data": {"type": "appStoreVersionLocalizations", "id": loc["id"]}},
                                   "image": {"data": {"type": "appAssetLibraryImages", "id": img_id}}}}}, fatal=False)
        print(("::notice::Placed " if r else "::warning::FAILED to place ") + kind + " on " + loc["attributes"]["locale"]); ok = ok and bool(r)
print("::notice::RESULT:", "header and search results placed" if ok else "something failed (see above)")
sys.exit(0 if ok else 1)
