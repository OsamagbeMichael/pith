import type { Metadata } from "next";
import { MENU, type Slug } from "@/lib/menu";

// The picture lives in the layout. Each page only carries its name, for search engines and screen readers.
const find = (slug: Slug) => MENU.find((x) => x.slug === slug)!;
export const about = (slug: Slug): Metadata => ({ title: find(slug).title, description: find(slug).about });
export function FruitPage({ slug }: { slug: Slug }) { const f = find(slug); return <main className="sr-only"><h1>{f.name}</h1><p>{f.about}</p></main>; }
