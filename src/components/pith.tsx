"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { MENU, type Stage } from "@/lib/menu";
import type { Scene } from "@/lib/scene";

// Lives in the layout, so moving between fruits never restarts the picture: the dust just travels.
export function Pith() {
  const path = usePathname(), item = MENU.find((x) => x.path === path) ?? MENU[0];
  const host = useRef<HTMLDivElement>(null), bar = useRef<HTMLSpanElement>(null), scene = useRef<Scene | null>(null), slug = useRef(item.slug);
  const [stage, setStage] = useState<Stage>("dust"), [hot, setHot] = useState(false), [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => { slug.current = item.slug; scene.current?.show(item.slug); }, [item.slug]);
  useEffect(() => {
    let on = true;
    (async () => {
      const font = getComputedStyle(document.body).getPropertyValue("--f-word");
      const [{ Scene }] = await Promise.all([import("@/lib/scene"), document.fonts.load(`100px ${font}`, MENU.flatMap((x) => x.rows).join(""))]);
      if (!on) return;
      const s = new Scene(host.current!, font, matchMedia("(prefers-reduced-motion: reduce)").matches, slug.current);
      s.onStage = setStage; s.onHot = setHot; s.onHeat = (h) => { if (bar.current) bar.current.style.transform = `scaleX(${h})`; };
      scene.current = s; setState("ready");
    })().catch((e) => { console.error(e); if (on) setState("failed"); });
    return () => { on = false; scene.current?.destroy(); scene.current = null; };
  }, []);

  const say = item.say[stage];
  return (
    <div data-stage={stage} className={`fixed inset-0 overflow-clip transition-colors duration-200 select-none ${hot ? "text-black" : "text-white"}`}>
      <div ref={host} className="absolute inset-0" />
      <header className="pointer-events-none absolute inset-x-5 top-3 flex items-center justify-between *:pointer-events-auto sm:inset-x-8 sm:top-5">
        <Link href="/" className="py-2 font-word text-[26px] leading-none">Pith</Link>
        <nav aria-label="Fruits" className="-mr-2.5 flex text-[15px]">
          {MENU.map((x) => <Link key={x.slug} href={x.path} aria-current={x === item ? "page" : undefined} className={`px-2.5 py-3 underline-offset-[5px] ${x === item ? "underline decoration-2" : "opacity-75 transition-opacity hover:opacity-100"}`}>{x.name}</Link>)}
        </nav>
      </header>
      <footer className="pointer-events-none absolute inset-x-5 bottom-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 sm:inset-x-8 sm:bottom-8">
        <div aria-live="polite">
          <p className="text-[19px] leading-snug">{say.line}</p>
          <p className="mt-0.5 text-[16px] leading-snug opacity-80">{state === "failed" ? "This needs 3D graphics, and your browser has them turned off." : say.hint}</p>
        </div>
        <button disabled={state !== "ready"} onClick={() => scene.current?.next()} className={`pointer-events-auto relative cursor-pointer overflow-clip rounded-full px-6 py-3.5 text-[15px] transition-[background-color,color,scale] duration-200 active:scale-95 ${hot ? "bg-black text-white" : "bg-white text-black"}`}>
          <span ref={bar} aria-hidden style={{ background: item.bar }} className={`absolute inset-0 origin-left scale-x-0 ${hot ? "hidden" : ""}`} />
          <span className="relative">{say.act}</span>
        </button>
      </footer>
    </div>
  );
}
