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
for machine in lp b db; do python3 machines.py $machine; done   # leg press, bench, dumbbell
for exercise in lp b; do python3 export.py $exercise; done      # one pose per step of the movement and per setting
python3 floor.py && python3 pack.py
```

## Add an exercise

1. Its machine in `model/machines.py`, its poses in `model/scenes.py`, its list of positions in `model/export.py`, its
   name in `EXERCISES` of `model/pack.py`; then compute the files.
2. Its texts, options and cameras in `src/exercises.ts`, what moves on the machine in `src/rigs.ts`, the lines drawn
   over it in `src/overlay.ts`.
3. The names that open it in `ios/Nuo/Features/Muscu/MuscuExercise3D.swift`, with tests: an exercise that only looks
   like it must not open it, since it would show the settings of another machine.

## Where the settings come from

- Seat: the angle of the knee at the start, measured on the modelled person for each of the 8 notches. Another person
  or another machine gives the same angle at another notch, which the text says.
- Backrest: the trend of Rodríguez-Ridao et al., 2020 (PMC7579505), measured with a barbell, shown as three levels.

## Sources and licences

- Body, skeleton, morphs, clothes, hair, eyes and skin: MakeHuman, released under
  [CC0](https://creativecommons.org/publicdomain/zero/1.0/) in 2020 (its `LICENSE.md` and
  [license page](https://static.makehumancommunity.org/about/license.html)). Its program is under the AGPL: none of
  it is used here, the scripts read the data files alone.
- Room: [gym_01](https://polyhaven.com/a/gym_01), Poly Haven, CC0.
- Machines and dumbbells: modelled in `model/machines.py`, without any brand.
- [three.js](https://threejs.org), MIT.
