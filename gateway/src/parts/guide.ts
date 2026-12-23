/** Kept out of the bots' instructions, which only name the command: read when a part is asked for. */

export const EXAMPLE = `// A phone stand in one band, printed on its side: no supports, and the layers run along the load.
export const params = { phoneWidth: 71.9, phoneHeight: 150, phoneDepth: 11, phoneMass: 204, angle: 65, width: 64, band: 5 };

export default (cad, p) => {
  const { draw, ribbon, softChamfer, softFillet } = cad;
  const a = (p.angle * Math.PI) / 180;
  const up = [Math.cos(a), Math.sin(a)]; // along the back rest, in the side view (Y to the back, Z up)
  const h = p.band / 2;
  const top = [2 + up[0] * 96, h + up[1] * 96];

  // Side view: lip, foot, rear leg, then the back rest down to the foot.
  const loop = ribbon([[-24.5, 17], [-20, h], [78, h], top, [2 + up[0] * 60, h + up[1] * 60]], p.band, [7, 14, 9]);
  const rest = ribbon([[2 + up[0] * 70, h + up[1] * 70], [2, h]], p.band);
  const solid = (outline) => outline.sketchOnPlane("YZ", -p.width / 2).extrude(p.width);
  let stand = solid(loop).fuse(solid(rest));

  // Laid on its side, +X is against the bed: a chamfer there prints clean, a fillet on the other side.
  stand = softChamfer(stand, 1, (e) => e.inPlane("YZ", p.width / 2));
  stand = softFillet(stand, 1.2, (e) => e.inPlane("YZ", -p.width / 2));

  // The phone with its case, leaning on the rest: checked against the stand, never exported.
  const back = [2 - h / Math.sin(a) + (p.band - h) / Math.tan(a) - 0.3, p.band + 0.3];
  const front = [-up[1] * p.phoneDepth, up[0] * p.phoneDepth];
  const phone = draw(back)
    .lineTo([back[0] + up[0] * p.phoneHeight, back[1] + up[1] * p.phoneHeight])
    .lineTo([back[0] + up[0] * p.phoneHeight + front[0], back[1] + up[1] * p.phoneHeight + front[1]])
    .lineTo([back[0] + front[0], back[1] + front[1]])
    .close()
    .sketchOnPlane("YZ", -p.phoneWidth / 2)
    .extrude(p.phoneWidth);

  return {
    title: "iPhone stand",
    parts: [{ name: "Stand", color: "#E4703A", shape: stand, lay: (s) => s.rotate(90, [0, 0, 0], [0, 1, 0]) }],
    references: [{ name: "iPhone", shape: phone, mass: p.phoneMass, look: "phone", from: [0, ...up] }],
    section: { axis: "x", at: 0 },
  };
};`;

const FORMA_STEP = (cli: string) => `7. The user prints with Forma, their own app (Bambu Lab A1 mini, 180 × 180 × 180 mm: the limit the checks use here). A part
   made to be printed goes there once it is finished and you have looked at its last picture, without asking: \`${cli} forma artifacts/<name>.stl --name "<title
   in the user's language>"\`. It takes the single .stl, or the .3mf of a part in several colors printed as one; for an
   assembly send each \`-<piece>.stl\`. Keep the design id it prints: a corrected part goes back with \`--design <id>\`.
   When the user asks to print it, add \`--print\` (\`--material PETG\` or \`TPU\` if they say so): Forma prepares it and gives
   time and weight. Only the user can start the print, in Forma, once the bed is clear: say so, and never that it prints.
`;

export const guide = (cli: string, forma = false) => `# Making a 3D part

You write a script, \`${cli} build\` turns it into an exact solid (OpenCascade, through replicad), writes the files and
checks them. Work like this:

1. Ask before you draw, when the answer changes the part and neither the message nor your memory gives it: what it holds
   and with which case, how it is fixed, one use or another. Two or three \`::question\` cards at most, the option you
   recommend first and marked so in the user's language ("3D printing (recommended)"), then stop. Nothing to choose, or
   a detail they can correct later: do not ask, say what you assumed.
   Then the dimensions. Look up the real ones of whatever the part holds or fits (maker's page), or ask the user to
   measure what only they can: a part a millimetre off is lost plastic. Count the phone's case, the screw's head, the
   cable.
2. Write \`artifacts/<name>.js\`: every dimension a named parameter, what the part is made for as a reference.
3. \`${cli} build artifacts/<name>.js\`. It writes, next to the script, the .html page to show, the .stl or .3mf to print, a
   .step to edit, and a .png with six views. Options: \`--set angle=70\` (a parameter, repeatable), \`--out artifacts/other-name\`,
   \`--bed 180x180x180\` (the user's printer), \`--min-wall 1.2\`.
4. Open the .png and look at it as the user will: is it the object asked for, is it good-looking, does the thing it holds
   sit right, is anything floating, missing or upside down? Read each line of the report. Fix every ERROR, fix or
   justify every WARNING, and build again: two or three rounds are normal. Never show a part you have not looked at.
5. Show a first version early: as soon as the shape is right, write one line and the \`::artifact\` line of the .html, and go
   on. The user opens it while you test and correct; the finished one gets its own line at the end.
6. Your answer opens with the result, not with what you are about to do: the \`::artifact\` line of the .html, then two or
   three lines with its size, supports or not, what it holds, and what they may want to adjust. The page lets them turn
   and cut the part, measure it, try it with what it holds, push or load it, and follow the printing and the assembly.
   Add the .stl, .3mf or .step when asked. "On the 3D part …, at its top (x 3.0, y …)": that is the spot they tapped on
   the page, in the coordinates of your script. Change the parameter, rebuild, check again.
${forma ? FORMA_STEP(cli) : ""}
\`${cli} check <file.stl>\` draws and checks a part made elsewhere.

## The script

\`export default (cad, p) => …\` returns one solid, or:

\`\`\`js
{
  title: "…",                          // names and texts are read by the user: their language
  parts: [{ name, shape, color: "#RRGGBB", lay, from }],
  references: [{ name, shape, mass, fixed, press, look, from }],
  place: "desk",                       // where they try it: "desk" or "kitchen"
  steps: [{ title, text, adds: ["Lid"] }], buy: ["4 M3 × 12 screws"],
  print: { walls: 3, infill: 25, material: "PETG" },   // when the usual 2 walls, 15 %, PLA are not enough
  section: { axis: "x", at: 0 },       // the cut of the picture
}
\`\`\`

- Several parts are placed as assembled. \`lay\` turns a part from how it is used to how it is printed.
- A reference is what the part is made for, never exported, checked for collisions: always give it, with the shape of the
  real thing, since the user sees it on the page. \`mass\` in grams: the report says whether it all tips over, and from which
  push. \`fixed: true\` for the table edge or the wall that holds the part: the report then says how much the part bends
  under the others and what would break it. \`press: true\` when the part grips it on purpose. \`look\` draws it as the real thing
  on the page: "phone" (also a tablet: its widest face is the screen), "headphones" (over-ear, hanging by their band),
  "wood", "metal", "fabric" or "glass". A wall needs none.
- \`from\`, a direction such as \`[0, 0, 1]\`: where a piece comes from when it is put in place, so that nothing goes through
  the part on the page. Give it for what slides along a slope or into a slot.
- \`steps\`, for an assembly or something to glue or screw: what each step adds, and one sentence on how. \`buy\`: everything
  that is not printed.

\`export const params = {…}\` gives the defaults of \`p\`. The function may be async.

Millimetres, Z up, front toward -Y. \`cad\` holds all of replicad:

- 2D: \`draw([x, y])\` then \`.lineTo\` \`.hLine\` \`.vLine\` \`.polarLine(length, degrees)\` \`.threePointsArcTo(end, via)\`
  \`.tangentArcTo\` \`.sagittaArcTo(end, sagitta)\` \`.smoothSplineTo\` \`.cubicBezierCurveTo(end, c1, c2)\`, ended by
  \`.close()\` or \`.closeWithMirror()\`; \`drawRoundedRectangle(w, h, r)\` and \`drawCircle(r)\` (centred), \`drawPolysides(r, n)\`,
  \`drawEllipse\`. Drawings combine: \`.fuse .cut .intersect .offset(d) .fillet(r) .translate .rotate(degrees) .mirror\`.
  Two outlines that share a stretch of line break when fused flat (the report says "not closed"): extrude each one, then
  fuse the solids.
- \`ribbon(points, thickness, radius or [one per bend])\`: the outline of a band that follows the points, bends and ends
  rounded. The quickest way to a clean stand, hook, clip, bracket or handle.
- \`fluted(radius, count, depth)\`: a circle with round grooves, for a foot, a knob, a vase. With
  \`.extrude(h, { twistAngle: 30, extrusionProfile: { profile: "linear", endFactor: 0.75 } })\` it turns and narrows as it rises.
- To 3D: \`drawing.sketchOnPlane("XY", height)\` (or "XZ", "YZ" with an offset), then \`.extrude(h)\`, \`.revolve()\` around the
  vertical axis of the drawing's plane (draw one half in "XZ", x ≥ 0), or \`.loftWith(otherSketch)\`. "XZ" points toward -Y:
  extrude goes to the front.
- Solids: \`.fuse .cut .intersect .translate(x, y, z) .rotate(degrees, [origin], [axis]) .mirror("XZ") .clone()\`,
  \`.shell(thickness, (f) => f.inPlane("XY", top))\` hollows and opens that face; \`makeCylinder(r, h, [base], [axis])\`,
  \`makeSphere(r)\`. A solid that is moved, turned or combined can be used up: \`.clone()\` it to use it twice.
- Edges: \`softFillet(shape, r, edges)\` and \`softChamfer\`, which take the largest size that fits up to r and say so.
  \`edges\`: \`(e) => e.inDirection("Z")\`, \`e.inPlane("XY", 8)\`, \`e.containsPoint([x, y, z])\`, \`e.ofLength((l) => l > 20)\`,
  \`e.inBox(corner, corner)\`, \`e.either([(f) => …, (f) => …])\`, \`e.not((f) => …)\`; left out, every edge.
  Fillets fail on tiny or tangent edges: round the 2D drawing first, fillet the solid last, the largest radius first.
- Text: \`await cad.useFont()\` then \`drawText("Julie", { fontSize: 12 })\`, extruded 0.6 mm out or cut 0.6 mm in.

## A part that prints well

- Walls 2 to 3 mm, 1.2 at least; a snap or a clip 1.5 to 2; around a screw as much plastic as the screw is wide.
- A plug needs its own room: about 25 mm straight out of the port, then the bend of the cable. A stand that charges the
  phone upright holds it that much above the desk; say so when a part leaves no room for it.
- Room between two parts: 0.2 mm to press together, 0.3 to slide, 0.5 for a lid; around something bought 0.3 to 0.5.
- Holes print small: add 0.3 mm to the diameter (M3: 3.4; heat-set insert M3: 4.0).
- Print without supports: nothing leaning over 45°, ceilings under 30 mm, a chamfer rather than a fillet on the edges
  that touch the bed, horizontal holes in a drop shape. Choose the way it lies first, and design for it.
- Strong along the layers, weak across: lay hooks, clips and brackets on their side.

## A part that looks designed

- One idea, not a pile of boxes: a continuous line, a single profile extruded, a shape that follows what it holds.
- Few radii, all related (say 12 outside, 7 inside for a 5 mm wall), large ones on the outline, 1 to 1.5 mm on every edge
  the hand meets. Equal thickness all over. Align edges, centre holes, keep the same margins.
- Remove what does no work: a window in a wide panel, a slot for the cable.
- Something left in sight deserves character: a foot that is fluted, twisted or narrows upward, a soft oval instead of a
  rectangle, one warm color. One such idea per object, and none on a part nobody sees. The page draws the textures as
  they are: keep them under about 60 grooves.

## Example: a phone stand

\`\`\`js
${EXAMPLE}
\`\`\`
`;
