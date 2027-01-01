// The three fruits: their words, lines and colours. No 3D in here, so the page can read it straight away.
export type Slug = "orange" | "pomegranate" | "walnut";
export type Stage = "dust" | "solid" | "open";
type Say = { line: string; hint: string; act: string };
type RGB = [number, number, number];
export type Item = { slug: Slug; name: string; path: string; title: string; about: string; rows: [string, string, string]; say: Record<Stage, Say>; bar: string;
  /** Page colours in linear light: shade, main, and the glow behind the fruit. Then the colour dust turns when it heats up. */
  flood: [RGB, RGB, RGB]; ember: RGB };

export const MENU: Item[] = [
  { slug: "orange", name: "Orange", path: "/", title: "Pith: everything has an inside", about: "An orange made of dust. Hold it and it turns solid. Pull it and it opens.", rows: ["hold", "pull", "pith"], bar: "#f24a17",
    flood: [[0.8, 0.052, 0.006], [1, 0.17, 0.02], [1, 0.33, 0.06]], ember: [1, 0.3, 0.06],
    say: { dust: { line: "Everything has an inside.", hint: "Press and hold the orange until it’s real.", act: "Make it real" }, solid: { line: "From out here it looks finished.", hint: "Grab it and pull.", act: "Open it" }, open: { line: "This is the part worth having.", hint: "Drag to look around.", act: "Put it back" } } },
  { slug: "pomegranate", name: "Pomegranate", path: "/pomegranate", title: "Pomegranate: Pith", about: "A pomegranate made of dust. Hold it, tear it, and three hundred glass seeds come out.", rows: ["hold", "tear", "seed"], bar: "#f0284f",
    flood: [[0.72, 0.012, 0.07], [1, 0.05, 0.13], [1, 0.16, 0.2]], ember: [1, 0.12, 0.2],
    say: { dust: { line: "This one is full.", hint: "Press and hold the pomegranate until it’s real.", act: "Make it real" }, solid: { line: "You’d never know from the skin.", hint: "Grab it and tear.", act: "Tear it open" }, open: { line: "Three hundred seeds, all of them loose.", hint: "Push them around, or drag to turn.", act: "Put them back" } } },
  { slug: "walnut", name: "Walnut", path: "/walnut", title: "Walnut: Pith", about: "A walnut made of dust. Hold it, then pull until the shell snaps.", rows: ["hold", "snap", "half"], bar: "#f5a31a",
    flood: [[0.84, 0.27, 0.008], [1, 0.45, 0.025], [1, 0.62, 0.12]], ember: [1, 0.5, 0.08],
    say: { dust: { line: "This one puts up a fight.", hint: "Press and hold the walnut until it’s real.", act: "Make it real" }, solid: { line: "There’s a line down the middle.", hint: "Grab it and pull until it snaps.", act: "Crack it" }, open: { line: "Two halves of one thing.", hint: "Drag to look around.", act: "Put it back" } } },
];
