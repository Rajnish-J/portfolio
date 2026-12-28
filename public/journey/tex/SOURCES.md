# Where these pictures came from

Everything here is made from photographs released under CC0 1.0 (public domain): free for any use,
with no credit required. Licences: <https://polyhaven.com/license> and
<https://docs.ambientcg.com/license/>.

`s/` holds smaller copies for phones. All but the skies were evened out to one middle grey, so that
the palette in `lib/journey-3d/palette.ts` still decides the colour.

| File                          | Made from                                                              |
| ----------------------------- | ---------------------------------------------------------------------- |
| `floor`, `floor-n`            | Poly Haven `forrest_ground_01`                                         |
| `litter`                      | Poly Haven `forest_leaves_02`                                          |
| `path`, `path-n`              | Poly Haven `dirt_floor`                                                |
| `rock`, `rock-n`              | Poly Haven `mossy_rock`                                                |
| `stone`, `stone-n`            | Poly Haven `rock_boulder_dry`                                          |
| `wall`, `wall-n`              | Poly Haven `sandstone_blocks_05`                                       |
| `bark`                        | Poly Haven `bark_brown_02`                                             |
| `sky-day`                     | Poly Haven `kloofendal_48d_partly_cloudy_puresky`                      |
| `sky-storm`                   | Poly Haven `overcast_soil_puresky`                                     |
| `sky-gold`                    | Poly Haven `evening_road_01_puresky`                                   |
| `sky-dusk`                    | Poly Haven `belfast_sunset_puresky`                                    |
| `leaves`, `leaves-cut`        | ambientCG `LeafSet002`, `004`, `017`–`019`, `022`–`024`, `Foliage001`, `006`, `008` |

`../paper.webp`, the paper at the campfires, is ambientCG `Paper006` with its edges torn and burnt.
The middle of it repeats both ways and each edge along its length, so `.j3d-paper` can frame a sheet
of any size with it.

The `-n` files hold the lean of the surface in red and green and its height in blue. `leaves-cut` is
the outline of `leaves`: the two are joined when they load (`lib/journey-3d/surfaces.ts`).
