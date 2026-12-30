import type { Exercise, Labels, ViewName } from "./exercises";
import { clamp, Tempo, TOTAL } from "./motion";
import type { ExerciseMeta } from "./pack";
import { Overlay } from "./overlay";
import type { Stage } from "./stage";

type Tab = "move" | "settings" | "muscles";
const TABS: Tab[] = ["move", "settings", "muscles"];
/** Colour of each level of effort in the muscle list. */
const HEAT = ["", "#a8412a", "#e2521f", "#ff6a2b"];
const EFFORT = [0, 0.3, 0.62, 1];
const PLAY = '<svg viewBox="0 0 24 24"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z"/></svg>';
const PAUSE = '<svg viewBox="0 0 24 24"><rect x="5" y="4" width="5" height="16" rx="1.5"/><rect x="14" y="4" width="5" height="16" rx="1.5"/></svg>';

const element = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const buttonOf = (event: Event) => (event.target as Element).closest("button");

/** The panel under the 3D view, and the clock that moves the person. */
export class Screen {
  private readonly tempo: Tempo;
  private readonly overlay: Overlay;
  private tab: Tab = "move";
  private view: ViewName | null = "move";
  private settingIndex = 0;
  private option: number;
  /** The setting shown, moving towards the chosen one. */
  private value: number;
  private clock = 0;
  private playing = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  /** Where a tapped step takes the clock. */
  private goal: number | null = null;
  /** 1 = the person waits at the start position while one adjusts the machine. */
  private still = 0;
  private last = 0;

  constructor(
    private readonly stage: Stage,
    private readonly exercise: Exercise,
    meta: ExerciseMeta,
    private readonly labels: Labels,
  ) {
    this.tempo = new Tempo(exercise.downFirst);
    this.option = exercise.initial;
    this.value = this.settingOf(this.option);
    this.overlay = new Overlay(stage, exercise, meta, labels, document.querySelector<SVGElement>("#over")!, element("names"));
    this.build();
    this.stage.onTouch = () => {
      this.view = null;
      this.drawViews();
    };
    addEventListener("resize", () => this.layout());
    this.show("move", 0);
    this.layout();
  }

  frame(now: number) {
    const elapsed = clamp((now - this.last) / 1000, 0, 0.05);
    this.last = now;
    this.advance(elapsed);

    const adjusting = this.tab === "settings";
    this.still += (Number(adjusting) - this.still) * Math.min(1, elapsed * 7);
    const target = this.settingOf(this.option);
    this.value += (target - this.value) * Math.min(1, elapsed * 6);
    if (Math.abs(target - this.value) < Math.abs(target) * 1e-3 + 1e-4) this.value = target;

    const { amount, phase } = this.tempo.at(this.clock);
    const raised = amount * (1 - this.still);
    this.stage.pose(this.value, raised < 1e-3 ? 0 : raised);
    const strength = this.tempo.strength(phase);
    this.stage.effort = this.exercise.muscles.map((muscle) => EFFORT[muscle.level(this.option)]! * strength);
    this.stage.render(now);
    this.overlay.draw({ tab: this.tab, setting: this.exercise.settings[this.settingIndex]!.kind, option: this.option, value: this.value, amount: raised, phase });
    if (this.tab === "move") this.drawTimeline();
  }

  /** The computed setting an option of the screen stands for. */
  private settingOf(option: number): number {
    return this.exercise.options.find(({ value }) => value === option)?.at ?? this.stage.rig.setting(option);
  }

  private advance(elapsed: number) {
    if (this.goal !== null) {
      const left = this.goal - this.clock;
      this.clock += clamp(left, -elapsed * 5, elapsed * 5);
      if (Math.abs(this.goal - this.clock) < 0.01) this.goal = null;
    } else if (this.playing && this.tab !== "settings") {
      this.clock = (this.clock + elapsed) % TOTAL;
    }
  }

  // MARK: Building and events

  private build() {
    const { exercise, labels } = this;
    element("stage").setAttribute("aria-label", labels.stage);
    element("tabs").innerHTML = TABS.map((tab) => `<button role="tab" data-tab="${tab}">${labels[tab]}</button>`).join("");
    element("steps").innerHTML = exercise.steps.map(([title], i) => `<button data-step="${i}">${title}</button>`).join("");
    element("avoid").innerHTML = `<li><strong>${labels.avoid}</strong></li>${exercise.avoid.map((text) => `<li>${text}</li>`).join("")}`;
    element("choices").innerHTML = exercise.settings.map((setting, i) => `<button data-setting="${i}">${setting.name}</button>`).join("");
    element("bar").setAttribute("aria-label", labels.progress);
    element("bar").innerHTML =
      this.tempo.phases.map(({ from, to }) => `<i style="left:${(from / TOTAL) * 100}%;width:calc(${((to - from) / TOTAL) * 100}% - 3px)"><b></b></i>`).join("") + '<div id="knob"></div>';
    this.setPlaying(this.playing);
    this.drawSetting();
    this.drawMuscles();

    element("tabs").onclick = (event) => {
      const tab = buttonOf(event)?.dataset.tab;
      if (tab) this.show(tab as Tab);
    };
    element("views").onclick = (event) => {
      const view = buttonOf(event)?.dataset.view;
      if (view) this.look(view as ViewName, 800);
    };
    element("play").onclick = () => this.setPlaying(!this.playing);
    element("steps").onclick = (event) => {
      const step = buttonOf(event)?.dataset.step;
      if (!step) return;
      this.setPlaying(false);
      this.goal = this.tempo.stepTimes[Number(step) as 0 | 1 | 2 | 3];
    };
    element("choices").onclick = (event) => {
      const index = buttonOf(event)?.dataset.setting;
      if (!index) return;
      this.settingIndex = Number(index);
      this.drawSetting();
      this.look(exercise.settings[this.settingIndex]!.kind, 1000);
    };
    element("setting").onclick = (event) => {
      const option = buttonOf(event)?.dataset.option;
      if (option === undefined) return;
      this.option = Number(option);
      this.drawSetting();
      this.drawMuscles();
      element("setting").querySelector<HTMLElement>(`[data-option="${option}"]`)?.focus({ preventScroll: true });
    };
    this.listenToBar();
  }

  private listenToBar() {
    const bar = element("bar");
    let dragging = false;
    const scrub = (event: PointerEvent) => {
      const { left, width } = bar.getBoundingClientRect();
      this.clock = clamp((event.clientX - left) / width, 0, 0.9999) * TOTAL;
    };
    bar.onpointerdown = (event) => {
      dragging = true;
      bar.setPointerCapture(event.pointerId);
      this.goal = null;
      this.setPlaying(false);
      scrub(event);
    };
    bar.onpointermove = (event) => {
      if (dragging) scrub(event);
    };
    bar.onpointerup = bar.onpointercancel = () => {
      dragging = false;
    };
    bar.onkeydown = (event) => {
      const step = { ArrowRight: 0.15, ArrowLeft: -0.15 }[event.key];
      if (!step) return;
      this.setPlaying(false);
      this.clock = clamp(this.clock + step, 0, TOTAL - 0.01);
      event.preventDefault();
    };
  }

  private show(tab: Tab, duration = 900) {
    this.tab = tab;
    for (const button of element("tabs").children) button.setAttribute("aria-selected", String((button as HTMLElement).dataset.tab === tab));
    for (const name of TABS) element(name).hidden = name !== tab;
    this.stage.showMuscles(tab === "muscles");
    this.stage.showControls(tab === "settings");
    this.look(tab === "settings" ? this.exercise.settings[this.settingIndex]!.kind : tab, duration);
  }

  private setPlaying(playing: boolean) {
    this.playing = playing;
    if (playing) this.goal = null;
    element("play").innerHTML = playing ? PAUSE : PLAY;
    element("play").setAttribute("aria-label", playing ? this.labels.pause : this.labels.play);
  }

  // MARK: Drawing

  private look(view: ViewName, duration: number) {
    this.view = view;
    const free = (innerHeight - element("sheet").offsetHeight - 76) / innerHeight;
    this.stage.look(this.exercise.views[view]!, free, duration);
    this.drawViews();
  }

  private layout() {
    this.stage.resize(innerWidth, innerHeight, element("sheet").offsetHeight - 60);
    this.overlay.resize(innerWidth, innerHeight, element("views").offsetTop + 46, innerHeight - element("sheet").offsetHeight);
    if (this.view) this.look(this.view, 0);
  }

  private drawViews() {
    const views: [ViewName, string][] = [["side", this.labels.side], ["move", "3/4"], ["other", this.exercise.otherView]];
    element("views").innerHTML = views.map(([view, name]) => `<button data-view="${view}" aria-pressed="${this.view === view}">${name}</button>`).join("");
  }

  private drawSetting() {
    [...element("choices").children].forEach((button, i) => button.setAttribute("aria-pressed", String(i === this.settingIndex)));
    const setting = this.exercise.settings[this.settingIndex]!;
    if (setting.text) {
      element("setting").innerHTML = `<p class="verdict">${setting.title}</p><p>${setting.text}</p>`;
      return;
    }
    const { tone, title, text } = this.exercise.verdict(this.option);
    const options = this.exercise.options
      .map(({ value, label, good }) => `<button data-option="${value}" class="${good ? "good" : ""}" aria-pressed="${value === this.option}">${label}</button>`)
      .join("");
    element("setting").innerHTML =
      `<div class="options" role="group" aria-label="${this.exercise.optionsLabel}">${options}</div>` + `<div aria-live="polite"><p class="verdict ${tone}">${title}</p><p>${text}</p></div>`;
  }

  private drawMuscles() {
    element("effort").innerHTML = this.exercise.muscles
      .map(({ name, level }) => {
        const effort = level(this.option);
        const marks = [1, 2, 3].map((mark) => `<u class="${mark <= effort ? "on" : ""}"></u>`).join("");
        return `<div>${name}<span role="img" aria-label="${this.labels.levels[effort]}" style="--heat:${HEAT[effort]}">${marks}</span></div>`;
      })
      .join("");
    element("note").textContent = this.exercise.muscleNote(this.option);
  }

  private drawTimeline() {
    const index = this.tempo.stepAt(this.clock);
    const [title, text] = this.exercise.steps[index]!;
    if (element("step-title").textContent !== title) {
      element("step-title").textContent = title;
      element("step-text").textContent = text;
      [...element("steps").children].forEach((button, i) => button.setAttribute("aria-current", String(i === index)));
    }
    const percent = (this.clock / TOTAL) * 100;
    element("knob").style.left = `${percent}%`;
    element("bar").setAttribute("aria-valuenow", String(Math.round(percent)));
    element("bar").querySelectorAll<HTMLElement>("b").forEach((fill, i) => {
      const { from, to } = this.tempo.phases[i]!;
      fill.style.transform = `scaleX(${clamp((this.clock - from) / (to - from), 0, 1)})`;
    });
  }
}
