import { describe, expect, test } from "bun:test";
import { CARD_GUIDE } from "../src/bots/instructions";
import { cardsFromToolText } from "../src/runner/tool-cards";

describe("card guide", () => {
  test("a recipe is a recipe card with scalable quantities and timers, never a facts card", () => {
    const recipe = CARD_GUIDE.slice(CARD_GUIDE.indexOf("  - Recipe → "), CARD_GUIDE.indexOf("Before suggesting a recipe"));
    expect(recipe).toContain("`::recipe {");
    expect(recipe).toContain('"quantity":160,"unit":"g"');
    expect(recipe).toContain('"timer":8');
    expect(recipe).toMatch(/never a `::facts` card of\s+calories/);
    expect(recipe).toContain("I cooked “<name>”: log one serving for dinner.");
  });

  test("meals and recipes carry a score out of 20 with the rubric that sets it", () => {
    const score = CARD_GUIDE.slice(CARD_GUIDE.indexOf("  - Score out of 20"));
    expect(score).toContain("every `::recipe` and `::meal`");
    expect(score).toContain("protein ≥ 30 / 20 / 10 g");
    expect(score).toContain("added sugars ≤ 5 / 12 / 25 g");
    expect(score).toContain("excellent 4, good 3, poor 1.5, bad 0");
  });

  test("a recipe first asks the ingredients at hand and the preferences, once", () => {
    const ask = CARD_GUIDE.slice(CARD_GUIDE.indexOf("Before suggesting a recipe"));
    expect(ask).toStartWith("Before suggesting a recipe, ask with `::question` cards");
    expect(ask).toContain("ingredients the user has at hand");
    expect(ask).toMatch(/Keep what\s+they answer in memory/);
  });
});

describe("articles to buy", () => {
  test("they go in one articles card, with what the shop's page says and nothing guessed", () => {
    expect(CARD_GUIDE).toMatch(/things to buy[^;]+`::articles` card, never a table/);
    const start = CARD_GUIDE.indexOf("- `::articles {");
    const articles = CARD_GUIDE.slice(start, CARD_GUIDE.indexOf("\n- ", start));
    const example = JSON.parse(articles.slice("- `::articles ".length, articles.indexOf("`:\n")));
    expect(example.items.map((i: { name: string; price: string }) => [i.name, i.price])).toEqual([["Damavand", "$78"], ["Half-zip sweater", "$65"]]);
    expect(articles).toContain("never guess an image address, a price or a material");
  });
});

describe("cardsFromToolText", () => {
  test("a titled key-value listing becomes a facts card, other lines stay around it", () => {
    const out = cardsFromToolText(
      "Bilan aujourd'hui :\nAucun repas enregistré.\nPoids (WHOOP) : 77.5 kg\nWHOOP : recovery 37 % · sommeil 86 % · effort 5.2",
    );
    const [note, card] = out.split("\n");
    expect(note).toBe("Aucun repas enregistré.");
    expect(card).toStartWith("::facts ");
    expect(JSON.parse(card!.slice(8))).toEqual({
      title: "Bilan aujourd'hui",
      items: [
        { label: "Poids (WHOOP)", value: "77.5 kg" },
        { label: "WHOOP", value: "recovery 37 % · sommeil 86 % · effort 5.2" },
      ],
    });
  });

  test("bold labels and bullets are accepted", () => {
    const out = cardsFromToolText("- **Calories** : 1 850 kcal\n- **Protéines** : 120 g");
    expect(JSON.parse(out.slice(8)).items).toEqual([
      { label: "Calories", value: "1 850 kcal" },
      { label: "Protéines", value: "120 g" },
    ]);
  });

  test("prose, URLs, single facts and existing cards are left alone", () => {
    const prose = "🛌 **Aujourd'hui samedi : repos.** Pas de séance prévue.\nLundi : sortie longue facile.";
    expect(cardsFromToolText(prose)).toBe(prose);
    expect(cardsFromToolText("Lien : https://x.fr")).toBe("Lien : https://x.fr");
    const card = '::weather {"location":"Paris"}\nVent : 10 km/h\nPluie : 0 mm';
    expect(cardsFromToolText(card)).toBe(card);
  });
});
