/* Stage 5 — Site 9, Wing C Interactive Teaser Dossier & Keypad Hand-Off
 * Fires cleanly from TownScene.onEnterFacility(collectedItems).
 * Honors the locked Site 9 lore from build-marginalia-threejs-game/story.ts:
 *   • Empty-handed check ("don't hold anything when you tune us")
 *   • Readable aged-paper documents (Relocation Notice, Okafor Day 112,
 *     Subject 7 Chart, Cessation +00:00..+07:00 Printout, Link Session 14, Unsigned Note)
 *   • Ward 3 access keypad (code: 3107) unlocking the final memory sequence. */
interface DossierDoc {
  id: string;
  title: string;
  kind: 'typed' | 'hand';
  body: string;
}

const DOCS: DossierDoc[] = [
  {
    id: 'notice',
    title: 'Notice of Relocation',
    kind: 'typed',
    body: `SITE 9 — ADMINISTRATION
NOTICE OF RELOCATION

All personnel assigned to Wing C are relocated, effective immediately.
Personal effects will be collected and returned in due course.
Do not remove documents, equipment or recordings from the site.

The receiver programme is closed.
(coffee ring, bottom left. still faintly sweet.)`,
  },
  {
    id: 'okafor',
    title: 'Research Log — Dr A. Okafor',
    kind: 'typed',
    body: `RESEARCH LOG — DR A. OKAFOR
Day 112.

Question, restated: not which region is active,
but which region goes dark LAST.

Claim under test: measurable activity persists for
approx. 7 minutes after cardiac death.

Each subject shows a distinct carrier frequency at rest.
Stable. Individual. A fingerprint.
Mine reads 12.4 Hz. Lewin calls it my "station".

[whiteboard corner note: WARD 3 ACCESS — 3 1 0 7]`,
  },
  {
    id: 'printout',
    title: 'EEG Printout — Cessation',
    kind: 'typed',
    body: `PATIENT: HALE, E. (SUBJECT 7) — Baseline: 33.9 Hz
CESSATION  +00:00 ... +07:00
+00:40  occipital ........ silent
+01:50  temporal ......... silent
+03:10  frontal .......... silent
+04:20  residual activity. origin: none
+05:30  residual activity rising
+06:58  rising

it was not shutting down.
it was turning toward something.
it turned toward us.`,
  },
  {
    id: 'link14',
    title: 'Link Log — Session 14',
    kind: 'typed',
    body: `LINK SESSION 14 — OKAFOR, A. / MARSH, L.
Both carriers forced to 58.2 Hz. Match held: 41 min.

Thoughts pass. I can feel Lewin's cold hands from here,
which are my hands. I wrote this. Ada wrote this.

Something else answered on the matched frequency.
The ward clock ran backwards for an hour.
The floor in here was wrong by a hand's width.

Command calls it God. Command wants what it can do.
i don't think it is a someone. i think it is a place, and it noticed.`,
  },
  {
    id: 'unsigned',
    title: 'Unsigned Note',
    kind: 'hand',
    body: `we smashed the receiver. it did not matter. the station stays open.
they relocate us in the morning.
we are going back in tonight. on purpose. both of us. one of us.

you. behind our eyes. if you found the receiver whole —
it was never broken. or you are remembering it whole.

don't hold anything when you tune us.
come empty-handed. we want to see you.`,
  },
];

export class FacilityOverlay {
  private el: HTMLDivElement | null = null;
  private open = false;

  constructor(private container: HTMLElement, private onReturn: () => void) {}

  show(collected: string[]): void {
    if (this.open) return;
    this.open = true;
    try { document.exitPointerLock?.(); } catch { /* ignore */ }

    const emptyHanded = collected.length === 0;
    const root = document.createElement('div');
    root.style.cssText =
      'position:fixed;inset:0;z-index:50;display:flex;flex-direction:column;' +
      'background:rgba(18,17,20,0.96);color:#ece3cf;font-family:"Special Elite",monospace;' +
      'padding:28px clamp(16px,4vw,52px);overflow:auto;pointer-events:auto;';
    root.addEventListener('keydown', (e) => e.stopPropagation());
    root.addEventListener('keyup', (e) => e.stopPropagation());

    const header = document.createElement('div');
    header.style.cssText = 'display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid rgba(236,227,207,0.2);padding-bottom:14px;margin-bottom:20px;gap:12px;flex-wrap:wrap;';
    header.innerHTML =
      `<div>` +
      `<div style="font:italic 34px 'IM Fell English',serif;letter-spacing:0.02em;">Site 9 — Wing C</div>` +
      `<div style="font-size:12px;opacity:0.65;margin-top:4px;">` +
      (emptyHanded
        ? 'STATUS: EMPTY-HANDED · RECEIVER OPEN'
        : `STATUS: CARRYING (${collected.length}) — ${collected.join(', ')} · Press G outside to drop`) +
      `</div></div>`;

    const backBtn = document.createElement('button');
    backBtn.textContent = '← Return to Wren’s Hollow';
    backBtn.style.cssText =
      'cursor:pointer;background:transparent;color:#ece3cf;border:1px solid rgba(236,227,207,0.45);' +
      'padding:8px 16px;font:14px "Special Elite",monospace;border-radius:3px;';
    backBtn.onclick = () => this.hide();
    header.appendChild(backBtn);

    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:minmax(220px,290px) 1fr;gap:22px;flex:1;min-height:0;';

    const sidebar = document.createElement('div');
    sidebar.style.cssText = 'display:flex;flex-direction:column;gap:8px;';

    const viewer = document.createElement('div');
    viewer.style.cssText =
      'background:#f0e6ce;color:#2b2620;padding:24px 28px;border-radius:3px 9px 4px 8px;' +
      'white-space:pre-wrap;line-height:1.6;min-height:280px;box-shadow:0 12px 32px rgba(0,0,0,0.45);';

    const showDoc = (doc: DossierDoc) => {
      viewer.style.fontFamily = doc.kind === 'hand' ? '"Caveat", cursive' : '"Special Elite", monospace';
      viewer.style.fontSize = doc.kind === 'hand' ? '24px' : '14px';
      viewer.textContent = `${doc.title}\n${'─'.repeat(Math.min(36, doc.title.length + 4))}\n\n${doc.body}`;
    };

    DOCS.forEach((doc, idx) => {
      const btn = document.createElement('button');
      btn.textContent = doc.title;
      btn.style.cssText =
        'cursor:pointer;text-align:left;padding:10px 12px;background:rgba(240,230,206,0.08);' +
        'color:#ece3cf;border:1px solid rgba(240,230,206,0.2);font:13px "Special Elite",monospace;border-radius:3px;';
      btn.onclick = () => showDoc(doc);
      sidebar.appendChild(btn);
      if (idx === 0) showDoc(doc);
    });

    // Ward 3 Keypad (Code: 3107)
    const kp = document.createElement('div');
    kp.style.cssText = 'margin-top:16px;padding:12px;border:1px solid rgba(236,227,207,0.24);border-radius:3px;';
    const kpLabel = document.createElement('div');
    kpLabel.style.cssText = 'font-size:11px;opacity:0.75;margin-bottom:6px;';
    kpLabel.textContent = 'WARD 3 CHAMBER KEYPAD';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;';
    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 4;
    input.placeholder = '----';
    input.style.cssText = 'width:82px;padding:6px 8px;background:#121114;color:#ece3cf;border:1px solid rgba(236,227,207,0.4);font:15px monospace;letter-spacing:0.25em;text-align:center;';
    const go = document.createElement('button');
    go.textContent = 'UNLOCK';
    go.style.cssText = 'cursor:pointer;padding:6px 12px;background:#a83e32;color:#f8f2e4;border:none;font:12px monospace;border-radius:2px;';
    const msg = document.createElement('div');
    msg.style.cssText = 'font-size:11px;margin-top:6px;min-height:14px;opacity:0.8;';
    go.onclick = () => {
      if (input.value.trim() === '3107') {
        msg.textContent = 'ACCESS GRANTED.';
        viewer.style.fontFamily = '"Caveat", cursive';
        viewer.style.fontSize = '27px';
        viewer.textContent =
          'MEM_FINAL · WARD 3\n────────────────────\n\n' +
          'OKAFOR / MARSH: "There. That’s them."\n' +
          'OKAFOR / MARSH: "No — that’s me. I remember this door."\n' +
          'OKAFOR / MARSH: "We’ve been behind their eyes the whole way in."\n' +
          'OKAFOR / MARSH: "Don’t turn around."\n\n' +
          (emptyHanded
            ? '(You came empty-handed. The dial settles silently on 58.2 Hz.)'
            : '(The steel dial clicks twice. Something notices what you carried in.)');
      } else {
        msg.textContent = 'INCORRECT CODE. Check Okafor’s log.';
      }
    };
    row.append(input, go);
    kp.append(kpLabel, row, msg);
    sidebar.appendChild(kp);

    grid.append(sidebar, viewer);
    root.append(header, grid);
    this.container.appendChild(root);
    this.el = root;
  }

  hide(): void {
    if (!this.open) return;
    this.open = false;
    this.el?.remove();
    this.el = null;
    this.onReturn();
  }

  dispose(): void {
    this.el?.remove();
    this.el = null;
    this.open = false;
  }
}
