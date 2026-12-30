import { exercise, type ExerciseId, labels, type Language } from "./exercises";
import { type BodyMeta, type ExerciseMeta, Pack, type PackSource } from "./pack";
import { Screen } from "./screen";
import { Stage } from "./stage";

declare global {
  interface Window {
    /** Set by the app before the page loads (Exercise3DView.swift). */
    nuoExercise?: { id: ExerciseId; language: Language };
    /** Filled by the data files. */
    nuoPacks?: { body?: PackSource<BodyMeta> } & Partial<Record<ExerciseId, PackSource<ExerciseMeta>>>;
  }
}

/** Data files are scripts: a page opened from the app's files may not fetch its neighbours. */
function load(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `exercise-3d-${name}.js`;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`${script.src} is missing`));
    document.head.append(script);
  });
}

const painted = () => new Promise((resolve) => setTimeout(resolve));

async function start({ id, language }: { id: ExerciseId; language: Language }) {
  const texts = labels(language);
  const loading = document.getElementById("loading")!;
  document.documentElement.lang = language;
  loading.querySelector("span")!.textContent = texts.loading;
  const progress = async (part: number) => {
    loading.querySelector("i")!.style.transform = `scaleX(${part})`;
    await painted();
  };
  try {
    await Promise.all([load("body"), load(id)]);
    await progress(0.3);
    const packs = window.nuoPacks!;
    const [body, moves] = await Promise.all([Pack.open(packs.body!), Pack.open(packs[id]!)]);
    // The texts of the data files weigh as much as what they hold.
    delete window.nuoPacks;
    await progress(0.6);
    const stage = new Stage(document.querySelector<HTMLCanvasElement>("#stage")!, id, body, moves);
    await progress(0.9);
    const screen = new Screen(stage, exercise(id, language), moves.meta, texts);
    const frame = (now: number) => {
      screen.frame(now);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame((now) => {
      frame(now);
      loading.classList.add("done");
      document.body.dataset.ready = "true";
    });
  } catch (error) {
    console.error(error);
    loading.innerHTML = `<span>${texts.failed}</span>`;
  }
}

/** In a plain browser: exercise-3d.html#leg-press,en */
function fromAddress() {
  const [id, language] = location.hash.slice(1).split(",");
  return { id: (id || "leg-press") as ExerciseId, language: (language || "fr") as Language };
}

void start(window.nuoExercise ?? fromAddress());
