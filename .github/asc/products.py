"""Set up Tomestead's Patron products in App Store Connect, and add the Terms of Use link to the app's
description. Safe to run again: anything that already exists is left as it is (and filled in if a piece is
missing). It never submits anything for review.

  Subscription group "Tomestead Patron":
    com.tomestead.patron.yearly   1 year   $24.99  Family Sharing on
    com.tomestead.patron.monthly  1 month  $2.99
  In-app purchase:
    com.tomestead.patron.lifetime non-consumable  $59.99
Each gets an English display name and description, availability in every territory, prices in every
territory (Apple's equivalents of the US price), and store/review/patron-plans.png as its review screenshot."""
import hashlib, json, os, sys, time, urllib.request, urllib.error
import jwt  # PyJWT

API = "https://api.appstoreconnect.apple.com"
BUNDLE = "com.tomestead.tomestead"
LOCALE = "en-US"
SHOT = "store/review/patron-plans.png"
TERMS = "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/"
KEY = open(os.environ["ASC_KEY_PATH"]).read()
NOTE = ("Patron is reached from the ••• menu → Become a Patron (or Customize → Trinkets → Patron decor). "
        "Patron perks: premium decor for the 3D reading room (Customize → Trinkets → Patron decor), a keepsake each month, "
        "new-release letters and the monthly Almanac (letters on the desk), Ask the tome and Your series (••• → Patron), "
        "seasons a week early, and a wax seal on shared pictures. Logging books stays free.")
SUBS = [
    dict(pid="com.tomestead.patron.yearly", ref="Patron Yearly", period="ONE_YEAR", price="24.99", family=True, level=1,
         name="Patron · Yearly", desc="All decor, the Almanac, letters and more"),
    dict(pid="com.tomestead.patron.monthly", ref="Patron Monthly", period="ONE_MONTH", price="2.99", family=False, level=2,
         name="Patron · Monthly", desc="All decor, the Almanac, letters and more"),
]
LIFE = dict(pid="com.tomestead.patron.lifetime", ref="Patron Lifetime", price="59.99",
            name="Patron for Life", desc="Every Patron perk, yours for good")

def token():
    now = int(time.time())
    return jwt.encode({"iss": os.environ["ISS"], "iat": now, "exp": now + 1100, "aud": "appstoreconnect-v1"},
                      KEY, algorithm="ES256", headers={"kid": os.environ["KID"], "typ": "JWT"})

def call(method, path, body=None, ok_codes=()):
    url = path if path.startswith("http") else API + path
    req = urllib.request.Request(url, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Authorization": "Bearer " + token(), "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req) as r:
            raw = r.read()
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        text = e.read().decode()
        if e.code in ok_codes: return {"_error": e.code, "_text": text}
        print(f"::error::{method} {path} -> {e.code}: {text[:1800]}")
        sys.exit(1)

def all_pages(path):
    out = []
    while path:
        r = call("GET", path); out += r.get("data", []); path = (r.get("links") or {}).get("next")
    return out

def rel(kind, id_): return {"data": {"type": kind, "id": id_}}

def upload_shot(create_path, kind, owner_rel, owner_kind, owner_id, existing):
    """the review screenshot (skipped if one is already there)"""
    if existing:
        print("   review screenshot: already there"); return
    data = open(SHOT, "rb").read()
    r = call("POST", create_path, {"data": {"type": kind, "attributes": {"fileName": os.path.basename(SHOT), "fileSize": len(data)},
                                            "relationships": {owner_rel: rel(owner_kind, owner_id)}}})["data"]
    for op in r["attributes"]["uploadOperations"]:
        chunk = data[op["offset"]: op["offset"] + op["length"]]
        req = urllib.request.Request(op["url"], method=op["method"], data=chunk, headers={h["name"]: h["value"] for h in op["requestHeaders"]})
        urllib.request.urlopen(req).read()
    call("PATCH", f"{create_path}/{r['id']}", {"data": {"type": kind, "id": r["id"], "attributes": {"uploaded": True, "sourceFileChecksum": hashlib.md5(data).hexdigest()}}})
    print("   review screenshot: uploaded")

territories = [t["id"] for t in all_pages("/v1/territories?limit=200")]
print(len(territories), "territories")

app = call("GET", f"/v1/apps?filter[bundleId]={BUNDLE}")["data"][0]
print("App:", app["attributes"]["name"], app["id"])

# ---------------- the subscription group and its two subscriptions ----------------
groups = call("GET", f"/v1/apps/{app['id']}/subscriptionGroups?limit=50")["data"]
group = next((g for g in groups if g["attributes"]["referenceName"] == "Tomestead Patron"), None)
if not group:
    group = call("POST", "/v1/subscriptionGroups", {"data": {"type": "subscriptionGroups", "attributes": {"referenceName": "Tomestead Patron"},
                                                         "relationships": {"app": rel("apps", app["id"])}}})["data"]
    print("Created the subscription group")
else: print("Subscription group: already there")
glocs = call("GET", f"/v1/subscriptionGroups/{group['id']}/subscriptionGroupLocalizations")["data"]
if not any(l["attributes"]["locale"] == LOCALE for l in glocs):
    call("POST", "/v1/subscriptionGroupLocalizations", {"data": {"type": "subscriptionGroupLocalizations",
        "attributes": {"locale": LOCALE, "name": "Tomestead Patron", "customAppName": "Tomestead"},
        "relationships": {"subscriptionGroup": rel("subscriptionGroups", group["id"])}}})
    print("  group display name: Tomestead Patron")

have = {s["attributes"]["productId"]: s for s in call("GET", f"/v1/subscriptionGroups/{group['id']}/subscriptions?limit=50")["data"]}
for S in SUBS:
    print("\n" + S["pid"])
    sub = have.get(S["pid"])
    if not sub:
        sub = call("POST", "/v1/subscriptions", {"data": {"type": "subscriptions", "attributes": {
            "name": S["ref"], "productId": S["pid"], "subscriptionPeriod": S["period"], "familySharable": S["family"],
            "groupLevel": S["level"], "reviewNote": NOTE}, "relationships": {"group": rel("subscriptionGroups", group["id"])}}})["data"]
        print("   created")
    else:
        print("   already there")
        if S["family"] and not sub["attributes"].get("familySharable"):
            call("PATCH", f"/v1/subscriptions/{sub['id']}", {"data": {"type": "subscriptions", "id": sub["id"], "attributes": {"familySharable": True}}})
            print("   Family Sharing: turned on")
    sid = sub["id"]
    locs = call("GET", f"/v1/subscriptions/{sid}/subscriptionLocalizations")["data"]
    if not any(l["attributes"]["locale"] == LOCALE for l in locs):
        call("POST", "/v1/subscriptionLocalizations", {"data": {"type": "subscriptionLocalizations",
            "attributes": {"locale": LOCALE, "name": S["name"], "description": S["desc"]}, "relationships": {"subscription": rel("subscriptions", sid)}}})
        print(f"   display name: {S['name']} / {S['desc']}")
    # available everywhere
    av = call("GET", f"/v1/subscriptions/{sid}/subscriptionAvailability", ok_codes=(404,))
    if "_error" in av or not av.get("data"):
        call("POST", "/v1/subscriptionAvailabilities", {"data": {"type": "subscriptionAvailabilities", "attributes": {"availableInNewTerritories": True},
            "relationships": {"subscription": rel("subscriptions", sid), "availableTerritories": {"data": [{"type": "territories", "id": t} for t in territories]}}}})
        print("   available in every territory")
    # prices: the US price, and Apple's equivalent in every other territory
    prices = call("GET", f"/v1/subscriptions/{sid}/prices?limit=200&include=territory")
    priced = {p["relationships"]["territory"]["data"]["id"] for p in prices.get("data", []) if p.get("relationships", {}).get("territory", {}).get("data")}
    if "USA" not in priced or len(priced) < len(territories) - 5:
        pts = all_pages(f"/v1/subscriptions/{sid}/pricePoints?filter[territory]=USA&limit=200")
        us = next((p for p in pts if p["attributes"]["customerPrice"] == S["price"]), None)
        if not us: sys.exit(f"::error::No US price point of ${S['price']} for {S['pid']}")
        eq = all_pages(f"/v1/subscriptionPricePoints/{us['id']}/equalizations?limit=200&include=territory")
        todo = [("USA", us["id"])] + [(p["relationships"]["territory"]["data"]["id"], p["id"]) for p in eq]
        n = 0
        for terr, ppid in todo:
            if terr in priced: continue
            r = call("POST", "/v1/subscriptionPrices", {"data": {"type": "subscriptionPrices", "attributes": {"preserveCurrentPrice": False},
                "relationships": {"subscription": rel("subscriptions", sid), "subscriptionPricePoint": rel("subscriptionPricePoints", ppid)}}}, ok_codes=(409,))
            if "_error" not in r: n += 1
        print(f"   prices: ${S['price']} in the US, and its equivalent in {n} more territories")
    else: print(f"   prices: already set ({len(priced)} territories)")
    usp = [p for p in call("GET", f"/v1/subscriptions/{sid}/prices?filter[territory]=USA&include=subscriptionPricePoint")["included"] if p["type"] == "subscriptionPricePoints"]
    print("   US price now:", [p["attributes"]["customerPrice"] for p in usp], "· Family Sharing:", call("GET", f"/v1/subscriptions/{sid}")["data"]["attributes"].get("familySharable"))
    shot = call("GET", f"/v1/subscriptions/{sid}/appStoreReviewScreenshot", ok_codes=(404,))
    upload_shot("/v1/subscriptionAppStoreReviewScreenshots", "subscriptionAppStoreReviewScreenshots", "subscription", "subscriptions", sid,
                existing=("_error" not in shot and shot.get("data")))

# ---------------- the lifetime purchase ----------------
print("\n" + LIFE["pid"])
iaps = all_pages(f"/v1/apps/{app['id']}/inAppPurchasesV2?limit=200")
iap = next((i for i in iaps if i["attributes"]["productId"] == LIFE["pid"]), None)
if not iap:
    iap = call("POST", "/v2/inAppPurchases", {"data": {"type": "inAppPurchases", "attributes": {
        "name": LIFE["ref"], "productId": LIFE["pid"], "inAppPurchaseType": "NON_CONSUMABLE", "reviewNote": NOTE, "familySharable": False},
        "relationships": {"app": rel("apps", app["id"])}}})["data"]
    print("   created")
else: print("   already there")
iid = iap["id"]
locs = call("GET", f"/v2/inAppPurchases/{iid}/inAppPurchaseLocalizations")["data"]
if not any(l["attributes"]["locale"] == LOCALE for l in locs):
    call("POST", "/v1/inAppPurchaseLocalizations", {"data": {"type": "inAppPurchaseLocalizations",
        "attributes": {"locale": LOCALE, "name": LIFE["name"], "description": LIFE["desc"]}, "relationships": {"inAppPurchaseV2": rel("inAppPurchases", iid)}}})
    print(f"   display name: {LIFE['name']} / {LIFE['desc']}")
av = call("GET", f"/v2/inAppPurchases/{iid}/inAppPurchaseAvailability", ok_codes=(404,))
if "_error" in av or not av.get("data"):
    call("POST", "/v1/inAppPurchaseAvailabilities", {"data": {"type": "inAppPurchaseAvailabilities", "attributes": {"availableInNewTerritories": True},
        "relationships": {"inAppPurchase": rel("inAppPurchases", iid), "availableTerritories": {"data": [{"type": "territories", "id": t} for t in territories]}}}})
    print("   available in every territory")
mp = call("GET", f"/v1/inAppPurchasePriceSchedules/{iid}/manualPrices?include=inAppPurchasePricePoint,territory&limit=50", ok_codes=(404,))
cur = [(x["attributes"].get("customerPrice"), x["relationships"].get("territory", {}).get("id")) for x in mp.get("included", []) if x["type"] == "inAppPurchasePricePoints"]
print("   current manual prices:", cur or "none")
if not cur:
    pts = all_pages(f"/v2/inAppPurchases/{iid}/pricePoints?filter[territory]=USA&limit=200")
    us = next((p for p in pts if p["attributes"]["customerPrice"] == LIFE["price"]), None)
    if not us: sys.exit(f"::error::No US price point of ${LIFE['price']} for the lifetime purchase")
    # the US is the base: Apple sets every other territory to its equivalent
    call("POST", "/v1/inAppPurchasePriceSchedules", {"data": {"type": "inAppPurchasePriceSchedules", "relationships": {
        "inAppPurchase": rel("inAppPurchases", iid), "baseTerritory": rel("territories", "USA"),
        "manualPrices": {"data": [{"type": "inAppPurchasePrices", "id": "${price-us}"}]}}},
        "included": [{"type": "inAppPurchasePrices", "id": "${price-us}", "attributes": {"startDate": None},
                      "relationships": {"inAppPurchasePricePoint": rel("inAppPurchasePricePoints", us["id"])}}]})
    print(f"   price: ${LIFE['price']} (other territories follow the US)")
else: print("   price: already set")
shot = call("GET", f"/v2/inAppPurchases/{iid}/appStoreReviewScreenshot", ok_codes=(404,))
upload_shot("/v1/inAppPurchaseAppStoreReviewScreenshots", "inAppPurchaseAppStoreReviewScreenshots", "inAppPurchaseV2", "inAppPurchases", iid,
            existing=("_error" not in shot and shot.get("data")))

# ---------------- the Terms of Use link at the end of the description ----------------
print("\nDescription")
vers = call("GET", f"/v1/apps/{app['id']}/appStoreVersions?filter[platform]=IOS&limit=20")["data"]
ed = [v for v in vers if v["attributes"]["appStoreState"] in ("PREPARE_FOR_SUBMISSION", "DEVELOPER_REJECTED", "REJECTED", "METADATA_REJECTED")]
if not ed: print("::warning::No version open for editing; the Terms link wasn't added")
else:
    for l in call("GET", f"/v1/appStoreVersions/{ed[0]['id']}/appStoreVersionLocalizations?limit=50")["data"]:
        d = l["attributes"].get("description") or ""
        if TERMS in d: print(f"   {l['attributes']['locale']}: Terms link already there"); continue
        nd = (d.rstrip() + "\n\n" if d.strip() else "") + "Terms of Use: " + TERMS
        call("PATCH", f"/v1/appStoreVersionLocalizations/{l['id']}", {"data": {"type": "appStoreVersionLocalizations", "id": l["id"], "attributes": {"description": nd}}})
        print(f"   {l['attributes']['locale']}: Terms link added")
print("\nDone. Nothing was submitted for review.")
