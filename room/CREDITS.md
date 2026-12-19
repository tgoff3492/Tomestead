# Credits

All 3D models and textures in `models/` and `tex/` come from [Poly Haven](https://polyhaven.com) and are CC0 (public domain): free to use for anything, no attribution required. They're credited here anyway, with thanks.

Models were shrunk for phones with gltf-transform (textures resized and converted to WebP, meshes simplified and compressed).

## Models
| File | Poly Haven asset |
|---|---|
| deskchair.glb | Green Chair 01 |
| armchair.glb | Arm Chair 01 (re-dyed: claret velvet, walnut frame) |
| ottoman.glb | Ottoman 01 (re-dyed cognac leather) |
| teacup.glb | Tea Set 01 (one cup and saucer) |
| clock.glb | Mantel Clock 01 |
| candlestick.glb | Wooden Candlestick |
| vase.glb | Brass Vase 01 |
| elephant.glb | Carved Wooden Elephant |
| sidetable.glb | Side Table Tall 01 |
| oillamp.glb | Vintage Oil Lamp |
| chandelier.glb | Chandelier 02 |
| plant.glb | Potted Plant 02 |
| painting.glb | Fancy Picture Frame 01 |
| grandfather.glb | Vintage Grandfather Clock 01 |
| cart.glb | Tomestead's own (modelled in Blender by `tools/cart.py`), with Poly Haven's Walnut Veneer |

### Shelf trinkets (`models/trinkets/`, picked in Customize → Trinkets)
Each is also rendered to a cut-out picture with its shadow for the Classic bookcase (`../tex/trinkets/`).

| File | Poly Haven asset |
|---|---|
| pottedplant.glb | Potted Plant 01 (shown at 30 cm) |
| aloe.glb | Potted Plant 04 |
| bookstack.glb | Book Encyclopedia Set 01 (three volumes, laid in a stack) |
| camera.glb | Camera 01 |
| compass.glb | Seadogs Compass |
| binoculars.glb | Vintage Binoculars |
| horse.glb | Horse Statue 01 |
| bust.glb | Marble Bust 01 (shown at 25 cm) |
| lion.glb | Lion Head (shown at 24 cm) |
| photo.glb | Standing Picture Frame 02 (glass removed; holds the Lake at dawn painting) |
| stonecat.glb | Concrete Cat Statue (shown at 20 cm) |
| oillantern.glb | Lantern 01 (unlit) |
| seashell.glb | Lambis Shell |
| brassvase.glb | Brass Vase 03 |
| chinavase.glb | Antique Ceramic Vase 01 (shown at 24 cm) |

### On the desk (`models/desk/`, picked in Customize → Reading table; also rendered for the Classic reading table in `../tex/table/`)
| File | Poly Haven asset |
|---|---|
| desklamp.glb | Industrial Pipe Lamp |
| teapot.glb | Tea Set 01 (the teapot and its lid) |
| glasses.glb | Round Spectacles (clear lenses) |
| magnifier.glb | Magnifying Glass 01 (laid flat) |
| watch.glb | Vintage Pocket Watch (laid flat) |
| journal.glb | Binder Notebook (the open one) |
| apple.glb | Food Apple 01 |

The candlestick (unlit), cup of tea, aloe and stack of books reuse `candlestick.glb`, `teacup.glb` and `trinkets/aloe.glb` / `trinkets/bookstack.glb`.

## Textures
Floral Jacquard (the rug: its damask recolored claret, with a woven border, medallion and fringe added in code, `tex/rug_claret.webp`), Herringbone Parquet (floor), Plastered Wall (walls), Wooden Panels (wainscot), Dark Wooden Planks (ceiling and beams), Oak Veneer 01 / Walnut Veneer / Lacquered Cherry Wood (bookcase, by your wood choice), Wool Boucle (rug weave), Brown Leather (tome cover and desk top), Bark Willow 02 (tome pedestal and firewood), Marble 01 (fireplace surround), Castle Brick 07 (firebox), Slate Floor 03 (hearth).

## Paintings (`tex/paintings/`, chosen in Customize → Paintings)
Both frames are Fancy Picture Frame 01. The landscapes are Poly Haven HDRIs (CC0), turned into flat views and then painted in oils in code (OpenCV's oil-painting filter, a varnish tone, canvas weave and brush relief):

| File | Poly Haven HDRI |
|---|---|
| golden_hills.webp | Rolling Hills |
| mountain_path.webp | Champagne Castle 1 |
| misty_pines.webp | Misty Pines |
| winter_wood.webp | Snowy Forest Path 01 |
| lake_dawn.webp | Lakeside Dawn |
| evening_water.webp | Small Harbour Sunset |
| forest_cliffs.webp | Neurathen Rock Castle |

`pastoral.webp` is the oil painting that comes on Fancy Picture Frame 01's own canvas. "Your own picture" is cropped to the frame and kept on that device only.

Family paintings (Customize → Paintings, for accounts marked `family: true`) are pictures the family added themselves; they live in Firebase Storage, never in this repo.

Sculpted for Tomestead: the purple frog (`models/trinkets/frog.glb`, a glazed ceramic figurine) — no Poly Haven model had one. It is built from scratch by `tools/frog.py` (Blender's Python module: `pip install bpy`; `python3 tools/frog.py -- out.glb`, then meshopt-compressed with gltf-transform).

Hand-built in code: the bookcase (modelled on the app's arched bookcase, with its bookends, labels and climbing vine), the pedestal desk, the fireplace and its fire, the branch pedestal, the mantel trophies, the rug and the lamp shade.

The spine cloth, leather and other textures in the app's own `tex/` folder are Tomestead's.
- Window view: [Borghese Gardens](https://polyhaven.com/a/borghese_gardens) HDRI (CC0), cut to a flat view and graded for day and night (`tex/window_day.webp`, `tex/window_night.webp`).
- Dollhouse setting (the pine wood around the house): [Brown Mud Leaves 01](https://polyhaven.com/a/brown_mud_leaves_01) for the forest floor (`tex/ground_diff.webp`) and [Pine Bark](https://polyhaven.com/a/pine_bark) for the trunks (`tex/bark_diff.webp`), both CC0 textures by Poly Haven.

## Keepsakes (Nov 28, 2026)
Poly Haven models, CC0, prepared with tools/trinkets-prep.mjs into models/trinkets/:
- Brass Goblets (goblets), Moon Rock 01 (moonrock), Gothic Statue (statue), Vintage Suitcase (suitcase),
  Spinning Wheel 01 (spinningwheel), Chess Set (chess), Bronze Whale Statue (whale), Mantel Clock 01 (clock),
  Treasure Chest (chest).
The dragon egg, rose under glass, skeleton key, orrery, quill and inkwell, globe, hourglass, wax seal,
doorstop tome, well-loved copy, glass ornament, the book nooks, the Christmas tree, garland and stockings
are made in code for Tomestead (room/src/keeps.js).

## Knight armour pack
`models/armour.glb` (a suit of plate), `models/banner.glb` (a lion banner) and the pieces in `models/later/` (a black knight's suit, a headless suit, a great helm, gauntlets, a shield, a cross banner, a dagger, a spur) come from the knight armour pack TJ supplied on 10 Dec 2026 (shrunk with gltf-transform: meshopt, WebP textures at 1024 px). Confirm the pack's licence covers use in the app before release.

### Floors (Customize → Room → Floor)
Herringbone Parquet, Dark Wooden Planks, Slate Floor 03, Wooden Floor 01, Wood Floor, Old Wooden Floor 03, Floor Tiles 06 and Patterned Terracotta Tiling, all from Poly Haven. `tex/floors/` holds the small swatches.
