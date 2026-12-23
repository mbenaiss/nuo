# 3D parts

Ask a bot for an object (« a stand for my iPhone, with room for the cable ») and it designs it, checks its own work,
then shows it in the conversation, to turn around, share or send to a slicer. The bot has a workshop for it,
`gateway/src/parts/`, run through its shell:

```sh
bun run ~/nuo/app/src/parts/cli.ts guide                        # what the bot reads first
bun run ~/nuo/app/src/parts/cli.ts build artifacts/support.js   # script → files, checks and views
bun run ~/nuo/app/src/parts/cli.ts check part.stl               # the same checks on a part made elsewhere
bun run ~/nuo/app/src/parts/cli.ts forma artifacts/support.stl  # put it in Forma, to print it
```

A profile's agents have the same command as `nuo-part`.

## What it does

The bot writes a short script with named dimensions. [replicad](https://replicad.xyz) turns it into an exact solid with
OpenCascade, the kernel of FreeCAD, compiled to WebAssembly: nothing to install on the host, no graphics card. `build`
writes next to the script:

| File | For |
|---|---|
| `.html` | the page the user opens from the conversation (below) |
| `.stl`, or `.3mf` when the part has a color or several pieces | the slicer, or the app's plain 3D view |
| `-<piece>.stl` | each piece of an assembly, laid as it is printed |
| `.step` | Fusion 360, FreeCAD… to edit it by hand |
| `.png` | six views for the bot: two corners, from below, front, right, and a cut |

and reports, as errors or warnings the bot corrects before showing anything: a surface that is not closed, loose pieces,
walls under 0.8 mm, faces that need supports, too little plastic on the bed, a part larger than the printer
(256 × 256 × 256 mm unless told otherwise), pieces that overlap. The object the part is made for goes in the script as a
reference: the report says whether they collide, how much room is left, whether it all tips over, and from which push. For
a part held by a table or a wall, it says how much it bends under its load and what would break it.

When something essential is open (which phone, which case, how it is fixed), the bot asks first, with the option it
recommends. It then shows a first version early, and goes on testing while the user looks at it.

## The page

One file, no network, on iPhone, on the Mac or in a browser (`src/parts/page/`, drawn with three.js, 2 to 4 MB of photographs included):

- **Editor**: its sizes are drawn around it from the start. Turn the part, cut it, measure between two points (the two
  sides of an opening give its free space, straight across), hide a piece, tap a spot and say what to change there.
  The apps put that sentence, with the coordinates of the spot, in the composer; elsewhere it is copied.
- **Try it**: the part on a desk or in a kitchen, with what it holds: photographs of real rooms, their light, real wood,
  a scanned plant (`src/parts/page/assets/`). It is pushed where the user keeps a finger, as hard as the slider says, and
  an arrow shows the force: it holds, slides or falls. A part that hangs is loaded instead: it bends, reddens where it
  suffers, and says when it would break. Several pieces come apart and back together.
- **See it here**, on an iPhone or an iPad: the camera opens and the part stands on the user's own table, at its real size.
  A part fixed to a desk or a wall is placed by the top of that desk, or against that wall, and slid to its edge.
- **Make it**: each piece printed layer by layer, walls and filling as a slicer lays them, then the assembly step by step, the settings and what to buy.

Tipping and sliding are computed from the shape, the weights and an ordinary friction (0.35). Bending and breaking come
from finite elements on small cubes (`strength.ts`), checked against the formula of a beam within 20 %. They are orders of
magnitude: they know neither the layers of a print nor its flaws. The weights are estimates too, the slicer has the last
word. Never hang anything over someone on the strength of this page.

## Printing with Forma

Forma is an app that slices a part and prints it on a Bambu Lab A1 mini. When it is one of the gateway's tool servers
(id `forma` in `config/tools.json`, through `scripts/mcp-http.ts`), the bots are told of the `forma` command and hand it
every part made to be printed: the file goes in Forma's library as a new design, `--design <id>` gives an existing one a
new version, and Forma's own alerts come back to the bot. The checks then use its 180 × 180 × 180 mm.

`--print` also asks for a print: Forma slices it and gives the time and the weight. **Nothing prints from Nuo.** The token
of the tool server can only ask; the user confirms in Forma, once the bed is clear. The agents of the other profiles do
not have the command: they cannot read the gateway's configuration.

## Limits

- Technical and everyday objects: stands, hooks, boxes, brackets, spare parts. Not figurines or organic shapes.
- The result depends on the model that runs the bot; pick the strongest one, in the conversation or for the bot.
- The script runs with the rights of the bot's shell: a bot in « ask » shows a card for the command, and a read-only bot
  is not told of the workshop.
