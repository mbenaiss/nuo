# Exercises in 3D

The page the Muscu screen opens on « 3D »: a person doing the exercise on the machine, the movement step by step, how
to set the seat or the bench, the muscles at work. It runs in a web view from files of the app: nothing comes from the
network.

| Where | What |
|---|---|
| `src/` | The page (TypeScript, three.js). `bun run build` writes `exercise-3d.{js,css,html}` in `ios/Nuo/Resources/Exercise3D/`. |
| `model/` | Python scripts that compute the body, the machines and the poses, and write the `exercise-3d-*.js` data files there. |
| `test/` | `bun test`: the texts in both languages, the movement's timing, the data files the app ships. |

The app sets `window.nuoExercise = { id, language }` before the page loads (`MuscuExercise3DView.swift`). To look at it
in a browser, serve the resources folder and open `exercise-3d.html#leg-press,fr`.

## Change the page

```sh
make exercises-check    # from the root: install, typecheck, tests, build
```

Commit the rebuilt files: CI fails if they do not match the sources.

## Compute the data files again

Only needed when a body, a machine or a pose changes. The scripts read three things that are not in this repository:

- `MAKEHUMAN`: a checkout of [makehuman](https://github.com/makehumancommunity/makehuman) (used at `a8bc2d5`);
- `MAKEHUMAN_ASSETS`: the `data` folder of MakeHuman's core assets 1.1.1 (clothes, hair, eyes, skin);
- `GYM`: a folder with `gym_01_2k.hdr` and `gym_01.jpg` from [Poly Haven](https://polyhaven.com/a/gym_01).

```sh
cd ios/Exercise3D/model
pip install numpy scipy trimesh embreex pillow bpy
move=pec-fly
python3 machines.py $move    # the machine and its soft shadows (one minute)
python3 export.py $move      # one pose per step of the movement and per setting
python3 floor.py $move       # the shadow on the floor
python3 pack.py $move        # the file of the app
```

Without a name, `floor.py` and `pack.py` do every exercise, and `pack.py` the body too (`pack.py body` for it alone).
The first two exercises keep their short names in the scripts: `lp` for the leg press, `b` for the bench, `db` for its
dumbbells.

## Add an exercise

1. **The movement and the machine**, one function of `model/gym.py` (machines with a weight stack), `cables.py`
   (columns and pulleys) or `free.py` (the others). It registers a `Move`: the values of the setting, `scene(setting,
   amount)` that poses the person and places the moving groups of the machine, `build()` that adds its parts, and four
   muscles. `moves.py` has the tools: `person`, `feet`, `hold` a bar, `Swing` for an arm that turns. Look at it with
   `python3 machines.py $move nobake && python3 preview.py $move look.png`, then compute the files.
2. **The texts, options and cameras** in `src/exercises/`, one function per exercise, and its id in `src/exercises.ts`.
   The drawings name points of the model (`points` of the `Move`, joints of the person): nothing else to write in the
   page, which reads poses, groups and points from the data file.
3. **The names that open it** in `ios/Nuo/Features/Muscu/MuscuExercise3D.swift`, with tests: an exercise that only
   looks like it must not open it, since it would show the settings of another machine.
4. **Its small picture** for the lists of the Muscu screen: its frame in `scripts/thumbnails.mjs`, then
   `node scripts/thumbnails.mjs $move` (needs Playwright). It is a photo of the page.
5. **The files in the app**: `xcodegen generate` in `ios/` adds `exercise-3d-<id>.js` and `.jpg` to the project.

A setting that moves the machine only (a roller, a pulley on a slide with the hands at the same place) is `still`: the
person is computed once, and the file is half the size.

## Where the settings come from

- Seat: the angle of the knee at the start, measured on the modelled person for each of the 8 notches. Another person
  or another machine gives the same angle at another notch, which the text says.
- Backrest of the incline bench: the trend of Rodríguez-Ridao et al., 2020 (PMC7579505), measured with a barbell, shown
  as three levels.
- The other machines: the joint is in front of the axle, the handles at the height the movement starts from, the
  forearm in line with the cable. The good notch is the one that does it for the modelled person, and the text gives
  the mark to look for on oneself rather than a number to copy.

## Sources and licences

- Body, skeleton, morphs, clothes, hair, eyes and skin: MakeHuman, released under
  [CC0](https://creativecommons.org/publicdomain/zero/1.0/) in 2020 (its `LICENSE.md` and
  [license page](https://static.makehumancommunity.org/about/license.html)). Its program is under the AGPL: none of
  it is used here, the scripts read the data files alone.
- Room: [gym_01](https://polyhaven.com/a/gym_01), Poly Haven, CC0.
- Machines, bars and dumbbells: modelled in `model/`, without any brand.
- [three.js](https://threejs.org), MIT.
