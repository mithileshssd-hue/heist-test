import { useEffect, useState } from "react";
import type { EventThemeId } from "../../data/heist";
import type { CharacterAnimationClip } from "../../types/heist";
import Button from "./Button";

interface EventDemoStudioProps {
  themeId: EventThemeId;
  performerName: string;
  onSuggestClip?: (clip: CharacterAnimationClip) => void;
}

const PAPERSPARK_SLIDES = [
  {
    code: "01 // ABSTRACT",
    title: "Framing a Clear Systems Problem Statement",
    summary:
      "Concise problem scope establishes why existing approaches fall short before diving into implementation.",
    bars: [
      { label: "CLARITY", val: 92 },
      { label: "NOVELTY", val: 78 },
      { label: "SCOPE", val: 85 },
    ],
    note: "Professor introduces the central hypothesis with measured pacing.",
    clip: "academic_start" as CharacterAnimationClip,
  },
  {
    code: "02 // ARCHITECTURE",
    title: "Modular Design & Reproducible Methodology",
    summary:
      "Explicit system boundaries, controlled datasets, and repeatable metrics anchor academic credibility.",
    bars: [
      { label: "RIGOR", val: 94 },
      { label: "REPEATABILITY", val: 88 },
      { label: "LATENCY", val: 74 },
    ],
    note: "Pointing toward core pipeline dependencies and measurement boundaries.",
    clip: "academic_action" as CharacterAnimationClip,
  },
  {
    code: "03 // BENCHMARKS",
    title: "Comparative Analysis Under Realistic Load",
    summary:
      "Visualizing tradeoffs honestly across baseline and proposed models strengthens panel confidence.",
    bars: [
      { label: "ACCURACY", val: 91 },
      { label: "EFFICIENCY", val: 86 },
      { label: "FOOTPRINT", val: 79 },
    ],
    note: "Highlighting empirical gains alongside documented boundary conditions.",
    clip: "academic_action" as CharacterAnimationClip,
  },
  {
    code: "04 // DEFENSE",
    title: "Structured Conclusion & Jury Q&A Readiness",
    summary:
      "Distill key findings into verifiable takeaways and anticipate practical deployment constraints.",
    bars: [
      { label: "SUMMARY", val: 95 },
      { label: "IMPACT", val: 89 },
      { label: "Q&A POISE", val: 93 },
    ],
    note: "Concluding gesture inviting panel inquiry and formal review.",
    clip: "academic_resolve" as CharacterAnimationClip,
  },
];

const QUIZ_QUESTIONS = [
  {
    prompt: "Which average time complexity applies to searching an item in a balanced BST with n nodes?",
    options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
    answerIndex: 1,
    explanation: "Balanced binary search trees halve the search space at each comparison step: O(log n).",
  },
  {
    prompt: "Which HTTP status code specifically indicates the client must authenticate to gain network access or resource authorization?",
    options: ["301 Moved Permanently", "401 Unauthorized", "409 Conflict", "503 Service Unavailable"],
    answerIndex: 1,
    explanation: "401 Unauthorized signals missing or invalid authentication credentials.",
  },
  {
    prompt: "In relational databases, which ACID property ensures committed transactions remain saved across power loss?",
    options: ["Atomicity", "Consistency", "Isolation", "Durability"],
    answerIndex: 3,
    explanation: "Durability persists committed state to non-volatile storage.",
  },
];

const INNOVATEX_STAGES = [
  {
    stage: "01 SPEC",
    label: "Schema & Contract",
    code: `interface TrackBrief {\n  id: string;\n  discipline: "Technical" | "Non-technical";\n  status: "TBA" | "CONFIRMED";\n}`,
    status: "Contract validated · 0 schema ambiguities",
    clip: "academic_start" as CharacterAnimationClip,
  },
  {
    stage: "02 GRAPH",
    label: "API & State Flow",
    code: `Client UI  -->  Query Router\n   |               |\n   v               v\nState Draft --> Verified Snapshot`,
    status: "Unidirectional state sync active",
    clip: "academic_action" as CharacterAnimationClip,
  },
  {
    stage: "03 BUILD",
    label: "Safe Compile & Bundle",
    code: `> tsc --noEmit          [PASS 0 errors]\n> vite build            [PASS 2.68s]\n> layout overflow check [PASS 0px]`,
    status: "Clean static build ready for preview",
    clip: "academic_action" as CharacterAnimationClip,
  },
  {
    stage: "04 PREVIEW",
    label: "Live App Interface",
    code: `DEPLOY TARGET: Campus Showcase Preview\nPASS STATE: Ready for Participant Review`,
    status: "Interactive prototype online",
    clip: "academic_resolve" as CharacterAnimationClip,
  },
];

function PapersParkDemo({ onSuggestClip }: { onSuggestClip?: (clip: CharacterAnimationClip) => void }) {
  const [slideIdx, setSlideIdx] = useState(0);
  const current = PAPERSPARK_SLIDES[slideIdx];

  const selectSlide = (idx: number) => {
    setSlideIdx(idx);
    onSuggestClip?.(PAPERSPARK_SLIDES[idx].clip);
  };

  return (
    <div className="demo-body demo-paperspark">
      <div className="demo-tabs" role="tablist" aria-label="Presentation deck slides">
        {PAPERSPARK_SLIDES.map((s, idx) => (
          <button
            key={s.code}
            type="button"
            role="tab"
            aria-selected={slideIdx === idx}
            className={`demo-tab-btn${slideIdx === idx ? " is-active" : ""}`}
            onClick={() => selectSlide(idx)}
          >
            {s.code}
          </button>
        ))}
      </div>

      <div className="demo-slide-stage">
        <div className="demo-slide-copy">
          <span className="demo-slide-kicker">{current.code}</span>
          <h3 className="display demo-slide-title">{current.title}</h3>
          <p>{current.summary}</p>
          <div className="demo-presenter-note">
            <b>STAGE NOTE:</b> {current.note}
          </div>
        </div>

        <div className="demo-slide-chart" aria-label="Research rubric illustration">
          {current.bars.map((bar) => (
            <div className="demo-bar-row" key={bar.label}>
              <div className="demo-bar-head">
                <span>{bar.label}</span>
                <strong>{bar.val}%</strong>
              </div>
              <div className="demo-bar-track">
                <span style={{ width: `${bar.val}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function PixelPerfectDemo({ onSuggestClip }: { onSuggestClip?: (clip: CharacterAnimationClip) => void }) {
  const [stage, setStage] = useState<"wireframe" | "tokens" | "polished">("polished");
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [palette, setPalette] = useState<"crimson" | "chalk" | "carbon">("crimson");

  const changeStage = (next: "wireframe" | "tokens" | "polished") => {
    setStage(next);
    onSuggestClip?.(
      next === "wireframe"
        ? "academic_start"
        : next === "tokens"
          ? "academic_action"
          : "academic_resolve",
    );
  };

  return (
    <div className="demo-body demo-pixel">
      <div className="demo-toolbar">
        <div className="demo-control-group" role="group" aria-label="Design fidelity stage">
          {(["wireframe", "tokens", "polished"] as const).map((st) => (
            <button
              key={st}
              type="button"
              className={`demo-tab-btn${stage === st ? " is-active" : ""}`}
              aria-pressed={stage === st}
              onClick={() => changeStage(st)}
            >
              {st === "wireframe" ? "01 Wireframe" : st === "tokens" ? "02 Color Tokens" : "03 Polished UI"}
            </button>
          ))}
        </div>

        <div className="demo-control-group" role="group" aria-label="Viewport preview mode">
          <button
            type="button"
            className={`demo-tab-btn${device === "desktop" ? " is-active" : ""}`}
            aria-pressed={device === "desktop"}
            onClick={() => setDevice("desktop")}
          >
            Desktop 16:9
          </button>
          <button
            type="button"
            className={`demo-tab-btn${device === "mobile" ? " is-active" : ""}`}
            aria-pressed={device === "mobile"}
            onClick={() => setDevice("mobile")}
          >
            Mobile 9:16
          </button>
        </div>

        <div className="demo-swatches" role="group" aria-label="Palette theme">
          {(["crimson", "chalk", "carbon"] as const).map((pal) => (
            <button
              key={pal}
              type="button"
              className={`demo-swatch swatch-${pal}${palette === pal ? " is-active" : ""}`}
              aria-pressed={palette === pal}
              onClick={() => setPalette(pal)}
            >
              {pal}
            </button>
          ))}
        </div>
      </div>

      <div className={`demo-artboard stage-${stage} device-${device} palette-${palette}`}>
        <div className="demo-artboard-chrome">
          <span>PF26 // ARTBOARD ({device.toUpperCase()})</span>
          <small>{stage.toUpperCase()}</small>
        </div>
        <div className="demo-artboard-canvas">
          <div className="demo-mock-hero">
            <span className="demo-mock-pill">SYMPOSIUM UI PREVIEW</span>
            <h4 className="display">PRECISION LAYOUT</h4>
            <p>Responsive component system adapting cleanly across breakpoints.</p>
          </div>
          <div className="demo-mock-cards">
            <div className="demo-mock-card">
              <b>GRID 12-COL</b>
              <span>Typography scale locked</span>
            </div>
            <div className="demo-mock-card">
              <b>CONTRAST AA</b>
              <span>Tokenized surfaces</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function TechTitansDemo({ onSuggestClip }: { onSuggestClip?: (clip: CharacterAnimationClip) => void }) {
  const [qIdx, setQIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(15);
  const [timerRunning, setTimerRunning] = useState(false);

  const q = QUIZ_QUESTIONS[qIdx];

  useEffect(() => {
    if (!timerRunning || selectedOpt !== null) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, selectedOpt]);

  const chooseOption = (optIdx: number) => {
    setSelectedOpt(optIdx);
    setTimerRunning(false);
    onSuggestClip?.(optIdx === q.answerIndex ? "academic_resolve" : "academic_action");
  };

  const nextQuestion = () => {
    const next = (qIdx + 1) % QUIZ_QUESTIONS.length;
    setQIdx(next);
    setSelectedOpt(null);
    setSecondsLeft(15);
    setTimerRunning(false);
    onSuggestClip?.("academic_start");
  };

  return (
    <div className="demo-body demo-quiz">
      <div className="demo-quiz-topbar">
        <span>
          QUESTION 0{qIdx + 1} / 0{QUIZ_QUESTIONS.length}
        </span>
        <div className="demo-quiz-timer" aria-label={`Countdown timer ${secondsLeft} seconds`}>
          <span className="demo-quiz-clock">{String(secondsLeft).padStart(2, "0")}S</span>
          <button
            type="button"
            className="demo-tab-btn"
            onClick={() => {
              if (secondsLeft === 0) setSecondsLeft(15);
              setTimerRunning((prev) => !prev);
            }}
          >
            {timerRunning ? "Pause Clock" : "Run 15s Clock"}
          </button>
        </div>
      </div>

      <h3 className="demo-quiz-prompt">{q.prompt}</h3>

      <div className="demo-quiz-options">
        {q.options.map((opt, idx) => {
          const isPicked = selectedOpt === idx;
          const isCorrect = selectedOpt !== null && idx === q.answerIndex;
          const isWrong = isPicked && idx !== q.answerIndex;
          return (
            <button
              key={opt}
              type="button"
              className={`demo-quiz-option${isCorrect ? " is-correct" : ""}${isWrong ? " is-wrong" : ""}`}
              onClick={() => chooseOption(idx)}
            >
              <span>0{idx + 1}</span>
              <b>{opt}</b>
            </button>
          );
        })}
      </div>

      <div className="demo-quiz-footer">
        <p className="demo-quiz-feedback">
          {selectedOpt === null
            ? "Select any option to inspect the sample explanation (stage demo only; does not count toward official competition)."
            : selectedOpt === q.answerIndex
              ? `Correct — ${q.explanation}`
              : `Review — ${q.explanation}`}
        </p>
        <Button tone="outline" onClick={nextQuestion}>
          <span>Next Sample Question</span>
        </Button>
      </div>
    </div>
  );
}

function InnovateXDemo({ onSuggestClip }: { onSuggestClip?: (clip: CharacterAnimationClip) => void }) {
  const [stepIdx, setStepIdx] = useState(0);
  const active = INNOVATEX_STAGES[stepIdx];

  const selectStage = (idx: number) => {
    setStepIdx(idx);
    onSuggestClip?.(INNOVATEX_STAGES[idx].clip);
  };

  return (
    <div className="demo-body demo-innovatex">
      <div className="demo-pipeline-steps" role="tablist" aria-label="Build pipeline stage">
        {INNOVATEX_STAGES.map((st, idx) => (
          <button
            key={st.stage}
            type="button"
            role="tab"
            aria-selected={stepIdx === idx}
            className={`demo-tab-btn${stepIdx === idx ? " is-active" : ""}`}
            onClick={() => selectStage(idx)}
          >
            <strong>{st.stage}</strong>
            <small>{st.label}</small>
          </button>
        ))}
      </div>

      <div className="demo-dev-split">
        <pre className="demo-code-window" aria-label="Safe development specification example">
          <code>{active.code}</code>
        </pre>
        <div className="demo-build-preview">
          <span className="demo-build-badge">BUILD STATUS</span>
          <h4 className="display">{active.label.toUpperCase()}</h4>
          <p>{active.status}</p>
          <div className="demo-build-nodes">
            {INNOVATEX_STAGES.map((st, i) => (
              <span
                key={st.stage}
                className={`demo-build-dot${i <= stepIdx ? " is-complete" : ""}`}
              >
                {st.stage}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function TreasureByteDemo({ onSuggestClip }: { onSuggestClip?: (clip: CharacterAnimationClip) => void }) {
  const TOKENS = [2, 3, 4, 5, 6];
  const [picked, setPicked] = useState<number[]>([2]);

  const sum = picked.reduce((a, b) => a + b, 0);
  const strictlyIncreasing = picked.every((val, i) => i === 0 || val > picked[i - 1]);
  const isSolved = picked.length === 3 && strictlyIncreasing && sum === 12;

  const toggleToken = (n: number) => {
    const exists = picked.includes(n);
    const next = exists ? picked.filter((x) => x !== n) : picked.length < 3 ? [...picked, n] : picked;
    setPicked(next);
    const nextSum = next.reduce((a, b) => a + b, 0);
    const solvedNow =
      next.length === 3 &&
      next.every((val, i) => i === 0 || val > next[i - 1]) &&
      nextSum === 12;
    onSuggestClip?.(solvedNow ? "academic_resolve" : "academic_action");
  };

  return (
    <div className="demo-body demo-puzzle">
      <div className="demo-clues-grid">
        <div className="demo-clue-card">
          <span>CLUE 01 // CARDINALITY</span>
          <b>Select exactly 3 checkpoint nodes.</b>
        </div>
        <div className="demo-clue-card">
          <span>CLUE 02 // ORDER</span>
          <b>Pick nodes in ascending order.</b>
        </div>
        <div className="demo-clue-card">
          <span>CLUE 03 // CHECKSUM</span>
          <b>Route sum must equal 12.</b>
        </div>
      </div>

      <div className="demo-token-row" role="group" aria-label="Puzzle logic checkpoint tokens">
        {TOKENS.map((num) => {
          const active = picked.includes(num);
          return (
            <button
              key={num}
              type="button"
              className={`demo-token-btn${active ? " is-active" : ""}`}
              aria-pressed={active}
              onClick={() => toggleToken(num)}
            >
              NODE 0{num}
            </button>
          );
        })}
      </div>

      <div className={`demo-puzzle-status${isSolved ? " is-solved" : ""}`}>
        <div>
          <span>
            ROUTE: {picked.length > 0 ? picked.map((n) => `0${n}`).join(" -> ") : "NONE"} · SUM ={" "}
            {sum}
          </span>
          <strong>
            {isSolved
              ? "CHECKPOINT SEQUENCE SOLVED (EDUCATIONAL DEMO)"
              : "Combine 3 ascending nodes totaling 12"}
          </strong>
        </div>
        <Button
          tone="outline"
          onClick={() => {
            setPicked([]);
            onSuggestClip?.("academic_start");
          }}
        >
          <span>Reset Route</span>
        </Button>
      </div>
    </div>
  );
}

export default function EventDemoStudio({
  themeId,
  performerName,
  onSuggestClip,
}: EventDemoStudioProps) {
  const studioLabels: Record<EventThemeId, { kicker: string; title: string }> = {
    paperspark: {
      kicker: "INTERACTIVE DEMO // PRESENTATION DECK",
      title: `${performerName}'s Research Briefing Simulator`,
    },
    "pixel-perfect": {
      kicker: "INTERACTIVE DEMO // UI TRANSFORMATION WORKBENCH",
      title: "Wireframe-to-Polished Surface Transformer",
    },
    "tech-titans": {
      kicker: "INTERACTIVE DEMO // QUIZ STAGE PRACTICE",
      title: "CS Fundamentals Timed Stage Simulation",
    },
    innovatex: {
      kicker: "INTERACTIVE DEMO // PROTOTYPE PIPELINE",
      title: "Concept-to-Interface Build Visualizer",
    },
    treasurebyte: {
      kicker: "INTERACTIVE DEMO // EDUCATIONAL LOGIC CIPHER",
      title: "Checksum Checkpoint Route Puzzle",
    },
  };

  const label = studioLabels[themeId];

  return (
    <section className={`event-demo-section demo-theme-${themeId}`} aria-label={label.title}>
      <div className="event-demo-head">
        <div>
          <span className="event-demo-kicker">{label.kicker}</span>
          <h2 className="display event-demo-title">{label.title}</h2>
        </div>
        <span className="event-demo-disclaimer">
          OPTIONAL STUDIO PREVIEW · OFFICIAL COMPETITION RULES MARKED TBA
        </span>
      </div>

      {themeId === "paperspark" && <PapersParkDemo onSuggestClip={onSuggestClip} />}
      {themeId === "pixel-perfect" && <PixelPerfectDemo onSuggestClip={onSuggestClip} />}
      {themeId === "tech-titans" && <TechTitansDemo onSuggestClip={onSuggestClip} />}
      {themeId === "innovatex" && <InnovateXDemo onSuggestClip={onSuggestClip} />}
      {themeId === "treasurebyte" && <TreasureByteDemo onSuggestClip={onSuggestClip} />}
    </section>
  );
}
