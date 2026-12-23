const en = {
  edit: "Editor", try: "Try it", make: "Make it",
  cut: "Cut", measure: "Measure", pieces: "Parts", change: "Change", recenter: "Recenter",
  measureHint: "Tap two points: two sides of an opening give its free space", measureNext: "Now the second point", freeSpace: "{mm} free", allSizes: "Overall sizes", changeHint: "Tap the spot to change", changeAsk: "What should change here?",
  send: "Send to the bot", copy: "Copy", copied: "Copied: paste it in the conversation", sent: "Ready in the conversation",
  spot: "On the 3D part “{title}”, at {part} {side} (x {x}, y {y}, z {z} mm): {text}",
  top: "on its top", bottom: "underneath", front: "on its front", back: "at its back", left: "on its left", right: "on its right",
  put: "Put in place", pushTop: "Push", restart: "Reset", atHome: "See it here", preparing: "Preparing…", noCamera: "It could not be shown in your room", push: "Push", load: "Load",
  tryStand: "Hold a finger on it to push there", tryHeld: "Move the slider to load it",
  tipsAt: "Tips over from {force}", slidesAt: "Slides from {force}", holdsAll: "Stays put",
  lean: "Lean {angle}°", fell: "It fell", slid: "It slides", stands: "It holds",
  bends: "Bends {mm} mm", breaks: "Would break", safe: "Good up to about {load}", amplified: "drawn ×{n}",
  estimate: "Estimate for printed PLA. Not a guarantee: never hang anything over someone.", estimateStand: "Computed from the shape and the weights.",
  supports: "Supports", none: "none", needed: "needed", walls: "Walls", infill: "Infill", material: "Material",
  about: "about {n} g", printer: "Bed", ask: "Prepare the print in Forma", askText: "Prepare the print of “{title}” in Forma.",
  explode: "Take apart", join: "Put together", step: "Step {n} of {of}", steps: "Steps", settings: "Settings", shopping: "To buy", play: "Play", pause: "Pause", previous: "Previous step", next: "Next step",
  layer: "Layer {n} of {of} · {z} mm", printStep: "Print “{name}”", printText: "{size}, about {n} g, {supports}. File: {file}", withSupports: "with supports", withoutSupports: "without supports",
  addStep: "Put “{name}” in place", done: "It is ready", doneText: "Try it for real, then tell the bot what to change.", weight: "Plastic in all",
  fileHint: "The files to print are next to this page in the conversation.", unknown: "This device cannot draw in 3D.",
};
type Strings = typeof en;
const fr: Strings = {
  edit: "Éditeur", try: "Essayer", make: "Fabriquer",
  cut: "Coupe", measure: "Mesurer", pieces: "Pièces", change: "Modifier", recenter: "Recentrer",
  measureHint: "Touche deux points : les deux côtés d’une ouverture donnent l’espace libre", measureNext: "Maintenant, le deuxième point", freeSpace: "{mm} libres", allSizes: "Cotes de la pièce", changeHint: "Touche l’endroit à changer", changeAsk: "Que faut-il changer ici ?",
  send: "Envoyer au bot", copy: "Copier", copied: "Copié : colle-le dans la conversation", sent: "Prêt dans la conversation",
  spot: "Sur la pièce 3D « {title} », {part} {side} (x {x}, y {y}, z {z} mm) : {text}",
  top: "sur le dessus", bottom: "en dessous", front: "à l’avant", back: "à l’arrière", left: "à gauche", right: "à droite",
  put: "Poser", pushTop: "Pousser", restart: "À zéro", atHome: "Voir chez moi", preparing: "Préparation…", noCamera: "Impossible de le montrer chez toi", push: "Poussée", load: "Charge",
  tryStand: "Garde le doigt dessus pour pousser à cet endroit", tryHeld: "Bouge le curseur pour charger",
  tipsAt: "Bascule à partir de {force}", slidesAt: "Glisse à partir de {force}", holdsAll: "Ne bouge pas",
  lean: "Penche de {angle}°", fell: "Il est tombé", slid: "Il glisse", stands: "Il tient",
  bends: "Plie de {mm} mm", breaks: "Casserait", safe: "Tient jusqu’à environ {load}", amplified: "dessiné ×{n}",
  estimate: "Estimation pour du PLA imprimé, sans garantie : ne suspends rien au-dessus de quelqu’un.", estimateStand: "Calculé avec la forme et les poids.",
  supports: "Supports", none: "aucun", needed: "à prévoir", walls: "Parois", infill: "Remplissage", material: "Matière",
  about: "environ {n} g", printer: "Plateau", ask: "Préparer l’impression dans Forma", askText: "Prépare l’impression de « {title} » dans Forma.",
  explode: "Démonter", join: "Remonter", step: "Étape {n} sur {of}", steps: "Étapes", settings: "Réglages", shopping: "À acheter", play: "Lire", pause: "Pause", previous: "Étape précédente", next: "Étape suivante",
  layer: "Couche {n} sur {of} · {z} mm", printStep: "Imprimer « {name} »", printText: "{size}, environ {n} g, {supports}. Fichier : {file}", withSupports: "avec supports", withoutSupports: "sans support",
  addStep: "Mettre en place « {name} »", done: "C’est prêt", doneText: "Essaie-le en vrai, puis dis au bot ce qu’il faut changer.", weight: "Plastique en tout",
  fileHint: "Les fichiers à imprimer sont à côté de cette page, dans la conversation.", unknown: "Cet appareil ne sait pas dessiner en 3D.",
};

export const language = navigator.language.toLowerCase().startsWith("fr") ? "fr" : "en";
const strings = language === "fr" ? fr : en;

export const t = (key: keyof Strings, values: Record<string, string | number> = {}) =>
  strings[key].replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ""));

export const number = (v: number, digits = 0) => v.toLocaleString(language, { minimumFractionDigits: 0, maximumFractionDigits: digits });

/** Kilograms, as one says them. */
export const weight = (kg: number) => (kg < 1 ? `${number(kg < 0.1 ? Math.round(kg * 1000) : Math.round(kg * 100) * 10)} g` : `${number(kg, kg < 10 ? 1 : 0)} kg`);
