import type { CSSProperties } from "react";
import { ScrollScene } from "./scroll-scene";

const TABS = ["#f2b84b", "#9ccbb3", "#eb9c88", "#a9bee3"];
// The twelve sample documents. "five" is a page's place in the hand of five that search picks for the deposit question.
const PAGES: { name: string; five?: number; managers?: boolean }[] = [
  { name: "Quotes and agreements", five: 0 }, { name: "Job site safety manual" }, { name: "Refund policy 2024", five: 1 }, { name: "Company vehicles" },
  { name: "Leave and time off" }, { name: "Refund policy 2026", five: 2 }, { name: "Manager guide to pay and conduct", managers: true }, { name: "Handling complaints", five: 3 },
  { name: "Tools and equipment" }, { name: "Workmanship warranty guide", five: 4 }, { name: "Scheduling guide" }, { name: "New technician training plan" },
];

/** How a question finds its paragraph. The picture is for the eyes only: the steps beside it say the same in text. */
export function BinderScene({ steps }: { steps: readonly (readonly [string, string])[] }) {
  return (
    <ScrollScene className="binder">
      <div className="scene-stage" aria-hidden="true" inert>
        <div className="scene-set">
          <div className="scene-actors">
            <p className="ask-bar"><span className="scrub">When does a customer get the full deposit back?</span></p>
            {PAGES.map(({ name, five, managers }, i) => {
              const fan = (five ?? 2) - 2;
              const place = {
                "--gx": `${1 + (i % 4) * 13.9}em`, "--gy": `${9 + Math.floor(i / 4) * 17.6}em`,
                "--fx": `${21.7 + fan * 9.6}em`, "--fy": `${23 + Math.abs(fan) * 1.6}em`, "--fr": `${fan * 7}deg`,
                "--lag": i / 11, zIndex: five === 2 ? 14 : managers ? 13 : 12 - Math.abs(fan),
              } as CSSProperties;
              return (
                <div key={name} style={place} className={`leaf scrub ${managers ? "leaf-managers" : five === 2 ? "leaf-found" : five === undefined ? "leaf-out" : "leaf-five"}`}>
                  <i style={{ background: TABS[i % 4] }} />
                  <b>{name}</b>
                  {managers ? <em>Managers only</em> : <span />}
                </div>
              );
            })}
            <div className="binder-cover scrub"><b>Staff documents</b></div>
            <div className="found scrub">
              <i style={{ background: TABS[1] }}>Refunds</i>
              <b>Refund policy 2026</b>
              <b className="text-ink">Deposits</b>
              <p><span className="found-mark scrub">A customer who cancels within 14 days of paying a deposit gets the full deposit back, as long as no special-order materials have been bought.</span></p>
              <p>After 14 days, or once special-order materials have been bought, we keep the cost of those materials and refund the rest of the deposit.</p>
            </div>
            <div className="checked scrub">
              {["The quote is on the page", "Every number matches"].map((text, i) => (
                <p key={text}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4"><path className={`tick tick-${i} scrub`} pathLength="1" d="M4 13l5 6L20 5" /></svg>{text}</p>
              ))}
            </div>
          </div>
        </div>
      </div>
      <ol className="scene-beats">
        {steps.map(([step, detail]) => (
          <li key={step}>
            <div>
              <h3 className="text-3xl leading-[1.05] font-bold sm:text-6xl">{step}</h3>
              <p className="mt-4 max-w-[34ch] text-lg text-board sm:text-xl">{detail}</p>
            </div>
          </li>
        ))}
      </ol>
    </ScrollScene>
  );
}
