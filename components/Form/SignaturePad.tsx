import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/useT";
import { cn } from "@/lib/utils";
import { Eraser } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

/**
 * A signature drawn with a finger, a pen or the mouse, kept as an SVG path `d`
 * in a 600×200 box — the shape the server stores and the website and the app
 * draw. Built the same way as theirs (travel-frontend lib/equipment.ts), so a
 * signature looks the same wherever it was made.
 */

export const SIGNATURE_BOX = { width: 600, height: 200 } as const;
export const SIGNATURE_MAX_CHARS = 30_000;
/** Fewer points than this is a tick, not a signature. */
export const SIGNATURE_MIN_POINTS = 10;

export type Point = [number, number];

const clamp = (n: number, max: number) => Math.round(Math.min(max, Math.max(0, n)));

/**
 * Strokes as one path `d`: each stroke an `M` then `L`s, whole numbers,
 * clamped to the box. A one-point stroke (a dot) draws to itself, so the
 * round caps still show it.
 */
export function strokesToPath(strokes: Point[][]): string {
  return strokes
    .filter((s) => s.length)
    .map((s) => {
      const pts = s.map(([x, y]) => `${clamp(x, SIGNATURE_BOX.width)} ${clamp(y, SIGNATURE_BOX.height)}`);
      return `M${pts[0]}${(pts.length > 1 ? pts.slice(1) : pts).map((p) => `L${p}`).join("")}`;
    })
    .join("");
}

/** Only M L Q C Z with numbers, as the server checks. */
const PATH_RX = /^(?:[MLQCZ](?:\s*-?\d+(?:\.\d+)?)*\s*)+$/;

/** Why a path cannot be sent, or null. */
export function signatureProblem(d: string): "empty" | "tooShort" | "tooLong" | "invalid" | null {
  if (!d) return "empty";
  if (d.length > SIGNATURE_MAX_CHARS) return "tooLong";
  if (!PATH_RX.test(d)) return "invalid";
  const points = (d.match(/-?\d+(?:\.\d+)?/g)?.length ?? 0) / 2;
  return points < SIGNATURE_MIN_POINTS ? "tooShort" : null;
}

// Points closer than this to the last one add length, not shape.
const MIN_STEP = 2;
// Drawn at twice the box, so the line is crisp on a tablet's screen.
const SCALE = 2;

/**
 * The pad. `onChange` hears the path after each stroke — or "" while there is
 * nothing usable (empty, too short, too long), so a form can simply require a
 * non-empty value. "Effacer" starts again.
 */
export default function SignaturePad({
  label,
  onChange,
  disabled,
  className
}: {
  /** Says whose signature it is; also the pad's accessible name. */
  label: string;
  onChange: (d: string) => void;
  disabled?: boolean;
  className?: string;
}) {
  const { t } = useT();
  const id = useId();
  const canvas = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Point[][]>([]);
  const drawing = useRef(false);
  const [problem, setProblem] = useState<ReturnType<typeof signatureProblem>>("empty");

  const pen = () => canvas.current?.getContext("2d") ?? null;

  useEffect(() => {
    const c = canvas.current;
    const g = c?.getContext("2d");
    if (!c || !g) return;
    g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    g.lineWidth = 2.5;
    g.lineCap = "round";
    g.lineJoin = "round";
    // The pad's own text colour: ink on paper, whatever the panel's theme.
    g.strokeStyle = getComputedStyle(c).color;
  }, []);

  const line = (from: Point, to: Point) => {
    const g = pen();
    if (!g) return;
    g.beginPath();
    g.moveTo(from[0], from[1]);
    g.lineTo(to[0], to[1]);
    g.stroke();
  };

  /** Where the pointer is, in the 600×200 box, whatever size the pad is shown at. */
  const at = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const r = e.currentTarget.getBoundingClientRect();
    return [
      ((e.clientX - r.left) * SIGNATURE_BOX.width) / r.width,
      ((e.clientY - r.top) * SIGNATURE_BOX.height) / r.height
    ];
  };

  const emit = () => {
    const d = strokesToPath(strokes.current);
    const p = signatureProblem(d);
    setProblem(p);
    onChange(p ? "" : d);
  };

  const clear = () => {
    strokes.current = [];
    pen()?.clearRect(0, 0, SIGNATURE_BOX.width, SIGNATURE_BOX.height);
    emit();
  };

  return (
    <div className={className}>
      <div className="mb-1 flex items-center justify-between gap-2">
        <span id={`${id}-label`} className="text-xs font-medium">
          {label}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 gap-1.5 text-xs"
          disabled={disabled || problem === "empty"}
          onClick={clear}
        >
          <Eraser className="size-3.5" />
          {t("eq.sign.clear")}
        </Button>
      </div>
      {/* Paper whatever the theme, left to right whatever the language. */}
      <div dir="ltr" className="relative overflow-hidden rounded-md border bg-white text-zinc-900">
        <canvas
          ref={canvas}
          width={SIGNATURE_BOX.width * SCALE}
          height={SIGNATURE_BOX.height * SCALE}
          aria-labelledby={`${id}-label`}
          aria-describedby={`${id}-hint`}
          className={cn(
            "block aspect-[3/1] w-full touch-none select-none",
            disabled ? "cursor-not-allowed opacity-50" : "cursor-crosshair"
          )}
          onPointerDown={(e) => {
            if (disabled || e.button > 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drawing.current = true;
            const p = at(e);
            strokes.current.push([p]);
            line(p, p);
          }}
          onPointerMove={(e) => {
            if (!drawing.current) return;
            const stroke = strokes.current[strokes.current.length - 1];
            const last = stroke[stroke.length - 1];
            const p = at(e);
            if (Math.hypot(p[0] - last[0], p[1] - last[1]) < MIN_STEP) return;
            stroke.push(p);
            line(last, p);
          }}
          onPointerUp={() => {
            if (!drawing.current) return;
            drawing.current = false;
            emit();
          }}
          onPointerCancel={() => {
            if (!drawing.current) return;
            drawing.current = false;
            emit();
          }}
        />
        {/* The line to sign on. */}
        <div className="pointer-events-none absolute inset-x-6 bottom-[22%] border-b border-dashed border-zinc-300" />
      </div>
      <p
        id={`${id}-hint`}
        className={cn(
          "mt-1 text-[11px]",
          problem === "tooShort" || problem === "tooLong"
            ? "text-amber-700 dark:text-amber-400"
            : "text-muted-foreground"
        )}
      >
        {problem === "tooShort"
          ? t("eq.sign.tooShort")
          : problem === "tooLong"
            ? t("eq.sign.tooLong")
            : t("eq.sign.hint")}
      </p>
    </div>
  );
}

/** A stored signature, read only: ink on paper, at whatever width it is given. */
export function SignatureView({ d, label, className }: { d: string; label: string; className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${SIGNATURE_BOX.width} ${SIGNATURE_BOX.height}`}
      role="img"
      aria-label={label}
      className={cn("block aspect-[3/1] w-full rounded-md border bg-white text-zinc-900", className)}
    >
      <path d={d} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
