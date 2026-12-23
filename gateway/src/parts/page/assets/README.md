# Photographs and scans of the 3D page

From [Poly Haven](https://polyhaven.com), under [CC0](https://creativecommons.org/publicdomain/zero/1.0/): free for any
use, no credit asked for. `../page.ts` puts the ones a page needs inside it.

| File | From | Made into |
|---|---|---|
| `desk-room`, `desk-light` | `poly_haven_studio` | a panorama turned to its best side; its far end out of focus |
| `kitchen-room`, `kitchen-light` | `studio_country_hall` | the same |
| `oak`, `walnut` | `oak_veneer_01`, `walnut_veneer_02` | 1536 px |
| `*-relief` | the same | red and green: the normal map (OpenGL); blue: the roughness; 1024 px |
| `wallpaper` | `lago_disola` | a view of the mountains, for the screens |
| `plant`, `notebook`, `board`, `lemon` | `potted_plant_04`, `binder_notebook`, `wooden_cutting_board`, `lemon` | fewer triangles, 512 px pictures, millimetres, Z up (`PackedProp` in `../data.ts`) |

`*-light.webp` is what the camera measured, 512 × 256, lossless: a byte `b` stands for a light of `2 ^ (b / 255 × 20 − 8)`,
and 0 for none. `../client/studio.ts` lights the parts with it.
