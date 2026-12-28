import { memo, useCallback, useEffect, useId, useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { createPortal } from "react-dom";
import { Apple, Check, ChevronDown, Crown, Feather, HandHeart, Headphones, Heart, HeartPulse, Info, Lock, Moon, Pencil, Sun, Weight, X, Zap } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { FoodIcon } from "@/components/pet/foods";
import { Parrot } from "@/components/pet/parrot";
import { useGaze, useTemper } from "@/components/pet/pet";
import { canTumble, usePhoneMotion } from "@/components/pet/phone-motion";
import { Scene } from "@/components/pet/scene";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { BUILD_FROM, FOODS, WEARY_FROM, appetiteOf, buildOf, conditionOf, excessOf, gainOf, isBroke, richnessOf, spiritOf } from "@/pet/care";
import type { Appetite, Build, Food, Nutrition, Richness, Spirit } from "@/pet/care";
import { isMeal } from "@/pet/habits";
import type { Look } from "@/pet/habits";
import { pull } from "@/pet/pull";
import type { Position } from "@/pet/pull";
import { PLAIN, WARDROBE, colorsOf, itemOf, owns } from "@/pet/wardrobe";
import type { Item, Slot } from "@/pet/wardrobe";
import { face, getUp, moved, pet, pluck, putToBed, react, serve, setCenterSide, usePet, useSleeping, vent } from "@/stores/pet";
import { MAX_NAME, purchase, putOn, rename, tryOn, useBelly, useCare, useCondition, useOutfit } from "@/stores/pet-care";
import { usePreferences } from "@/stores/preferences";

type Tab = "food" | "feathers" | "clothes" | "gear";

const TABS: { value: Tab; label: string; icon: LucideIcon }[] = [
  { value: "food", label: "Comida", icon: Apple },
  { value: "feathers", label: "Penas", icon: Feather },
  { value: "clothes", label: "Roupas", icon: Crown },
  { value: "gear", label: "Fone", icon: Headphones },
];

/** What each tab offers, and the part of the parrot that its pictures show. */
const GROUPS: Record<Exclude<Tab, "food">, { slot: Slot; label: string; crop: string }[]> = {
  feathers: [{ slot: "feathers", label: "Penas", crop: "-40 -10 600 660" }],
  clothes: [
    { slot: "head", label: "Cabeça", crop: "0 -110 530 560" },
    { slot: "eyes", label: "Olhos", crop: "60 40 440 440" },
    { slot: "neck", label: "Pescoço", crop: "50 300 340 340" },
  ],
  gear: [
    { slot: "phones", label: "Fone", crop: "20 30 460 460" },
    { slot: "pocket", label: "Bolso", crop: "188 410 200 200" },
  ],
};

const STILL: Look = { body: "still" };
const STOWED: Look = { body: "still", phones: "stowed" };
/** From this price on, an item gets a golden card. */
const SPECIAL = 150;
/** Pixels before a press on a food becomes a drag. */
const DRAG_START = 8;
const NOTICE_MS = 2800;
const GAIN_MS = 1300;
const FEATHER_MS = 2200;

const APPETITES: Record<Appetite, { label: string; bar: string; icon: LucideIcon }> = {
  full: { label: "Cheio", bar: "bg-sky-400", icon: Apple },
  fed: { label: "Satisfeito", bar: "bg-emerald-400", icon: Apple },
  hungry: { label: "Com fome", bar: "bg-orange-400", icon: Apple },
  sick: { label: "Doente", bar: "bg-red-500", icon: HeartPulse },
};
const BUILDS: Record<Build, { label: string; bar: string }> = {
  slim: { label: "Em forma", bar: "bg-emerald-400" },
  chubby: { label: "Fofinho", bar: "bg-yellow-300" },
  fat: { label: "Gordinho", bar: "bg-orange-400" },
  round: { label: "Redondo", bar: "bg-red-500" },
};
const SPIRITS: Record<Spirit, { label: string; bar: string }> = {
  sad: { label: "Triste", bar: "bg-sky-400" },
  calm: { label: "Tranquilo", bar: "bg-yellow-300" },
  happy: { label: "Feliz", bar: "bg-emerald-400" },
  radiant: { label: "Radiante", bar: "bg-pink-400" },
};
const RICHNESS: Record<Richness, { label: string; text: string; color: string }> = {
  light: { label: "Leve", text: "Quase não engorda", color: "text-emerald-700 dark:text-emerald-400" },
  medium: { label: "Média", text: "Só engorda se cheio", color: "text-amber-700 dark:text-amber-400" },
  rich: { label: "Gordurosa", text: "Sempre engorda", color: "text-red-700 dark:text-red-400" },
};
const FOOD_GROUPS: { value: Food["group"]; label: string }[] = [
  { value: "fruit", label: "Frutas" },
  { value: "vegetable", label: "Verduras e legumes" },
  { value: "grain", label: "Grãos e castanhas" },
];
const NUTRIENTS: { key: keyof Nutrition; label: string; unit: string }[] = [
  { key: "kcal", label: "Energia", unit: "kcal" },
  { key: "protein", label: "Proteína", unit: "g" },
  { key: "fat", label: "Gordura", unit: "g" },
  { key: "carbs", label: "Carboidrato", unit: "g" },
  { key: "fiber", label: "Fibra", unit: "g" },
];

const seedCount = (n: number) => `${n} ${n === 1 ? "semente" : "sementes"}`;
const plate = "rounded-2xl bg-black/50 text-white backdrop-blur-sm";
const focusRing = "outline-none focus-visible:ring-3 focus-visible:ring-ring";

function Name() {
  const name = useCare((s) => s.name);
  const [editing, setEditing] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const cancelled = useRef(false);

  if (!editing) {
    return (
      <span className="flex min-w-0 items-center">
        <h1 className="truncate text-lg font-bold">{name}</h1>
        <Button
          ref={button}
          variant="ghost"
          size="icon"
          title="Mudar o nome"
          aria-label="Mudar o nome"
          onClick={() => {
            cancelled.current = false;
            setEditing(true);
          }}
          className="shrink-0 rounded-full text-white hover:bg-white/20 hover:text-white compact:size-10"
        >
          <Pencil />
        </Button>
      </span>
    );
  }
  return (
    <Input
      autoFocus
      defaultValue={name}
      maxLength={MAX_NAME}
      aria-label="Nome do papagaio"
      enterKeyHint="done"
      spellCheck={false}
      onFocus={(event) => event.currentTarget.select()}
      onKeyDown={(event) => {
        if (event.key === "Escape") cancelled.current = true;
        if (event.key === "Escape" || event.key === "Enter") event.currentTarget.blur();
      }}
      onBlur={(event) => {
        setEditing(false);
        const before = useCare.getState().name;
        if (!cancelled.current) rename(event.currentTarget.value);
        if (useCare.getState().name !== before) react({ kind: "greet", facing: 1 });
        requestAnimationFrame(() => button.current?.focus());
      }}
      className="h-9 w-44 border-white/40 bg-black/30 text-base text-white dark:bg-black/30"
    />
  );
}

/** Falls from where it was pulled out. */
function Plucked({ at }: { at: Position }) {
  const outfit = useOutfit();
  return createPortal(
    <svg aria-hidden viewBox="0 0 26 64" className="pet-feather" style={{ ...colorsOf(outfit), left: at.x, top: at.y } as CSSProperties}>
      <path d="M13 2c14 14 14 38 1 52-14-14-15-38-1-52z" className="pet-tail-light" />
      <path d="M13 2c-14 14-13 38 1 52z" className="pet-tail-dark" />
      <path d="M13 12l1 50" stroke="#fff" strokeOpacity=".7" strokeWidth="2" strokeLinecap="round" />
    </svg>,
    document.body,
  );
}

/** The same parrot that lives in the app, larger and in one place. */
function Bird({ onPluck }: { onPluck: () => void }) {
  const element = useRef<HTMLDivElement>(null);
  const grab = useRef<{ x: number; y: number; from: Position; pulling: boolean } | null>(null);
  const pulled = useRef(false);
  const [feather, setFeather] = useState<(Position & { key: number }) | null>(null);
  const look = usePet((s) => s.look);
  const sequence = usePet((s) => s.sequence);
  const facing = usePet((s) => s.facing);
  const reaction = usePet((s) => s.reaction);
  const ms = usePet((s) => s.ms);
  const outfit = useOutfit();
  const belly = useBelly();
  const temper = useTemper();
  useGaze(element);
  usePhoneMotion(element, () => ({
    // Measured from the branch, where it returns to.
    begin() {
      if (!canTumble()) return null;
      element.current!.getAnimations().forEach((animation) => animation.cancel());
      return { x: 0, y: 0 };
    },
    bounds() {
      const box = element.current!.parentElement!.getBoundingClientRect();
      const scene = element.current!.closest("[data-pet-scene]")!.getBoundingClientRect();
      const slack = box.width * 0.1;
      return { left: scene.left - box.left - slack, right: scene.right - box.right + slack, top: scene.top - box.top, bottom: 0 };
    },
    move: ({ x, y }) => element.current!.style.setProperty("transform", `translate(${x}px, ${y}px)`),
    end() {
      const node = element.current;
      if (!node) return;
      const from = node.style.transform;
      node.style.removeProperty("transform");
      node.animate([{ transform: from || "none" }, { transform: "none" }], { duration: 450, easing: "ease-in-out" });
      // There is nowhere to run to in here.
      moved();
      vent();
    },
    turned: vent,
  }));
  useEffect(() => {
    setCenterSide(() => 1);
    face(1);
  }, []);
  useEffect(() => {
    if (!feather) return;
    const timer = setTimeout(() => setFeather(null), FEATHER_MS);
    return () => clearTimeout(timer);
  }, [feather]);

  /** From the screen to the drawing, which may be mirrored. */
  function inDrawing(event: PointerEvent): Position {
    const drawing = element.current!.querySelector<SVGSVGElement>(".pet-parrot")!;
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(drawing.getScreenCTM()!.inverse());
  }

  function letGo() {
    const node = element.current!;
    const from = node.style.getPropertyValue("--pet-pull");
    grab.current = null;
    node.style.removeProperty("--pet-pull");
    node.removeAttribute("data-pulling");
    return from;
  }

  function onPointerDown(event: PointerEvent) {
    pulled.current = false;
    if (event.button !== 0 || grab.current || element.current!.closest("[data-tumbling]")) return;
    if (!(event.target as Element).closest(".pet-tail")) return;
    grab.current = { x: event.clientX, y: event.clientY, from: inDrawing(event), pulling: false };
  }

  function onPointerMove(event: PointerEvent) {
    const start = grab.current;
    if (!start) return;
    const node = element.current!;
    if (!start.pulling) {
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) < DRAG_START) return;
      start.pulling = pulled.current = true;
      // On the stage, because the drawing is replaced with every look.
      node.setPointerCapture(event.pointerId);
      node.setAttribute("data-pulling", "");
    }
    const { transform, plucked } = pull(start.from, inDrawing(event));
    node.style.setProperty("--pet-pull", transform);
    if (!plucked) return;
    letGo();
    // With its beak full it does not even notice.
    if (!pluck()) return;
    setFeather({ x: event.clientX, y: event.clientY, key: Date.now() });
    onPluck();
  }

  function onPointerEnd() {
    if (!grab.current) return;
    const from = letGo();
    if (!from) return;
    element.current!
      .querySelector(".pet-pull")
      ?.animate([{ transform: from }, { transform: "none" }], { duration: 350, easing: "cubic-bezier(.3, 2.2, .5, 1)" });
  }

  return (
    <div
      ref={element}
      aria-hidden
      className="pet-stage size-full cursor-pointer"
      data-temper={temper}
      style={{ "--pet-ms": `${reaction ? ms : 1000}ms` } as CSSProperties}
      onMouseDown={(event) => event.preventDefault()}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onClick={(event) => {
        if (pulled.current) return;
        // The air around it does not count.
        if ((event.target as Element).closest(".pet-body, .pet-feet")) pet();
      }}
    >
      <div className="pet-flip" data-facing={facing}>
        <Parrot key={sequence} look={look} outfit={outfit} belly={belly} />
      </div>
      {feather && <Plucked key={feather.key} at={feather} />}
    </div>
  );
}

interface GaugeProps {
  name: string;
  /** Takes the place of the name where there is little room. */
  icon: LucideIcon;
  label: string;
  bar: string;
  /** From 0 to 100. */
  value: number;
  marks?: number[];
}

function Gauge({ name, icon: Icon, label, bar, value, marks = [] }: GaugeProps) {
  return (
    <div className="mt-2 grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 text-xs leading-none compact:mt-1.5 compact:grid-cols-[auto_1fr_4rem] compact:gap-x-1.5">
      <span className="text-white/75" aria-hidden>
        <Icon className="hidden size-3 compact:block" />
        <span className="compact:hidden">{name}</span>
      </span>
      <span className="font-semibold compact:order-last" aria-hidden>
        {label}
      </span>
      <div
        role="meter"
        aria-label={name}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        aria-valuetext={`${label}, ${value} de 100`}
        title={`${name}: ${value} de 100`}
        className="relative col-span-2 h-2 overflow-hidden rounded-full bg-white/25 compact:col-span-1 compact:h-1.5"
      >
        <div className={cn("h-full rounded-full transition-[width] duration-700", bar)} style={{ width: `${value}%` }} />
        {marks.map((mark) => (
          <span key={mark} className="absolute inset-y-0 w-0.5 bg-black/60" style={{ left: `${mark}%` }} />
        ))}
      </div>
    </div>
  );
}

/** How fat it is, with a mark where each build begins. */
function Fatness() {
  const weight = useCare((s) => Math.round(s.weight));
  const build = useCare((s) => buildOf(s.weight));
  return <Gauge name="Peso" icon={Weight} {...BUILDS[build]} value={weight} marks={Object.values(BUILD_FROM)} />;
}

function Joy() {
  const joy = useCare((s) => Math.round(s.joy));
  const spirit = useCare((s) => spiritOf(s.joy));
  const angry = useCare((s) => s.angry);
  const state = angry ? { label: "Bravo", bar: "bg-red-500" } : SPIRITS[spirit];
  return <Gauge name="Felicidade" icon={Heart} {...state} value={joy} />;
}

/** What it has left before it needs to rest. */
function Stamina() {
  const energy = useCare((s) => 100 - Math.round(s.fatigue));
  const exhausted = useCare((s) => s.exhausted);
  const weary = useCare((s) => s.fatigue >= WEARY_FROM);
  const state = exhausted
    ? { label: "Cansado", bar: "bg-red-500" }
    : weary
      ? { label: "Ofegante", bar: "bg-orange-400" }
      : { label: "Disposto", bar: "bg-emerald-400" };
  return <Gauge name="Energia" icon={Zap} {...state} value={energy} />;
}

/** How it feels, in words; its belly shows the rest. */
function Appetites() {
  const appetite = useCare((s) => appetiteOf(s.satiety));
  const { label, bar, icon: Icon } = APPETITES[appetite];
  const alert = appetite === "hungry" || appetite === "sick";
  return (
    <div className="flex items-center gap-2">
      <span className={cn("grid size-7 shrink-0 place-items-center rounded-full text-black compact:size-5", bar, alert && "game-alert")}>
        <Icon className="size-4 compact:size-3" aria-hidden />
      </span>
      <p className="text-sm font-semibold compact:text-xs">{label}</p>
    </div>
  );
}

/** Seeds, and how far the next one is. */
function Purse({ onAsk }: { onAsk: () => void }) {
  const seeds = useCare((s) => s.seeds);
  const next = useCare((s) => Math.floor((s.heard / 60_000) * 20) * 5);
  return (
    <button
      type="button"
      title="Como ganhar sementes"
      onClick={onAsk}
      className={cn(plate, focusRing, "flex shrink-0 items-center gap-2 px-3 py-2")}
    >
      <FoodIcon food="seeds" className="size-7" />
      <span className="text-left">
        <span key={seeds} className="game-bump block text-lg leading-none font-bold tabular-nums">
          {seeds}
          <span className="sr-only"> sementes</span>
        </span>
        <span className="mt-1 block h-1.5 w-10 overflow-hidden rounded-full bg-white/25" aria-hidden>
          <span className="block h-full rounded-full bg-amber-300" style={{ width: `${next}%` }} />
        </span>
      </span>
    </button>
  );
}

/** Turns the lights off, or back on. */
function BedButton({ onRefused }: { onRefused: (text: string) => void }) {
  const asleep = useSleeping();
  const busy = usePet((s) => isMeal(s.reaction));
  const Icon = asleep ? Sun : Moon;
  return (
    <button
      type="button"
      data-pet-bed
      title={asleep ? "Acordar" : "Dormir"}
      aria-disabled={busy}
      onClick={() => {
        if (busy) return;
        if (asleep) getUp();
        else if (!putToBed()) onRefused("Agora ele não consegue dormir");
      }}
      className={cn(plate, focusRing, "flex h-10 items-center gap-2 px-3 text-sm font-semibold", busy && "opacity-55")}
    >
      <Icon className="size-5 text-amber-300" aria-hidden />
      <span className="rail:sr-only">{asleep ? "Acordar" : "Dormir"}</span>
    </button>
  );
}

/** One line at the foot of the scene: what just happened or what to do now. */
function Hint({ notice, dragging }: { notice: string; dragging: boolean }) {
  const condition = useCondition();
  const poor = useCare(isBroke);
  const full = useCare((s) => appetiteOf(s.satiety) === "full");
  const fat = useCare((s) => buildOf(s.weight) !== "slim");
  const asleep = useSleeping();
  const exhausted = useCare((s) => s.exhausted);
  const angry = useCare((s) => s.angry);
  const sad = useCare((s) => spiritOf(s.joy) === "sad");
  let text = "Toque nele para fazer carinho";
  if (dragging) text = "Solte no papagaio";
  else if (notice) text = notice;
  else if (asleep) text = "Dormindo. Toque nele para acordar";
  else if (angry) text = "Bravo! Dê um tempo a ele ou uma comida";
  else if (poor) text = "Ouça música para ganhar sementes";
  else if (condition === "sick") text = "Doente! Qualquer comida cura";
  else if (exhausted) text = fat ? "Cansado! O peso tira o fôlego dele" : "Cansado! Ele precisa descansar";
  else if (condition === "hungry") text = "Com fome! Dê uma comida a ele";
  else if (sad) text = "Triste. Faça carinho ou toque música";
  else if (full) text = "Ele está cheio. Mais comida engorda";
  else if (fat) text = "Dançar ajuda a emagrecer";
  return (
    <p role="status" key={text} className={cn(plate, "game-notice px-4 py-2 text-center text-sm font-medium text-balance rail:px-3 rail:text-xs")}>
      {text}
    </p>
  );
}

/** Offers to buy what is being tried on. */
function Offer({ onBought }: { onBought: (text: string) => void }) {
  const trial = useCare((s) => s.trial);
  const seeds = useCare((s) => s.seeds);
  if (!trial) return null;
  const item = itemOf(trial.slot, trial.id);
  const missing = item.price - seeds;
  return (
    <div className={cn(plate, "game-notice flex max-w-full items-center gap-2 p-1.5 pl-4 rail:pl-1.5")}>
      <span className="min-w-0 truncate text-sm font-semibold rail:sr-only">{item.name}</span>
      <button
        type="button"
        disabled={missing > 0}
        onClick={() => {
          if (!purchase(trial.slot, trial.id)) return;
          react({ kind: "admire" });
          onBought(`${item.name} agora é seu!`);
        }}
        className={cn(
          focusRing,
          "game-press mb-1 flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-4 text-sm font-bold",
          missing > 0
            ? "bg-neutral-600 text-white [--edge:#3a3a3a]"
            : "bg-emerald-400 text-emerald-950 [--edge:#0b7a55] hover:bg-emerald-300",
        )}
      >
        {missing > 0 ? (
          <>
            <Lock className="size-4" aria-hidden /> Faltam {seedCount(missing)}
          </>
        ) : (
          <>
            Comprar <FoodIcon food="seeds" className="size-5" /> {item.price}
          </>
        )}
      </button>
      <button
        type="button"
        title="Tirar"
        aria-label={`Tirar ${item.name}`}
        onClick={() => tryOn(null)}
        className={cn(focusRing, "grid size-10 shrink-0 place-items-center rounded-xl hover:bg-white/20")}
      >
        <X className="size-5" />
      </button>
    </div>
  );
}

const cardStyle =
  "game-press relative mb-1 flex min-w-0 flex-col items-center gap-1 rounded-2xl border-2 border-transparent bg-secondary p-2 text-center [--edge:color-mix(in_oklab,var(--secondary),black_28%)]";

/** The tag at the foot of a card. */
function Price({ price, missing }: { price: number; missing: number }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-full px-2 text-xs font-bold tabular-nums",
        missing > 0 ? "bg-foreground/10 text-muted-foreground" : "bg-amber-300 text-amber-950",
      )}
    >
      {missing > 0 ? <Lock className="size-3" aria-hidden /> : <FoodIcon food="seeds" className="size-4" />}
      <span aria-hidden>{price}</span>
      <span className="sr-only">
        {seedCount(price)}
        {missing > 0 && `, faltam ${missing}`}
      </span>
    </span>
  );
}

function FoodCard(props: {
  food: Food;
  waiting: boolean;
  selected: boolean;
  onSelect: (food: Food) => void;
  onServe: (food: Food) => void;
  onDrag: (food: Food | null) => void;
}) {
  const { food, waiting, selected, onSelect, onServe, onDrag } = props;
  const missing = useCare((s) => Math.max(0, food.price - s.seeds));
  const gain = useCare((s) => Math.ceil(gainOf(s, food)));
  const richness = RICHNESS[richnessOf(food)];
  const unavailable = waiting || missing > 0;
  const press = useRef<{ x: number; y: number; dragging: boolean } | null>(null);
  const dragged = useRef(false);
  const ghost = useRef<HTMLDivElement>(null);
  const [from, setFrom] = useState<{ x: number; y: number } | null>(null);

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    const start = press.current;
    if (!start) return;
    const { clientX: x, clientY: y } = event;
    if (!start.dragging) {
      if (Math.hypot(x - start.x, y - start.y) < DRAG_START) return;
      start.dragging = true;
      dragged.current = true;
      setFrom({ x, y });
      onDrag(food);
    }
    if (ghost.current) ghost.current.style.translate = `${x}px ${y}px`;
  }

  function onPointerEnd(event: PointerEvent) {
    const start = press.current;
    press.current = null;
    if (!start?.dragging) return;
    setFrom(null);
    onDrag(null);
    const target = document.elementFromPoint(event.clientX, event.clientY);
    if (event.type === "pointerup" && target?.closest("[data-pet-scene]")) onServe(food);
  }

  return (
    <div className="relative compact:w-21 compact:shrink-0" onPointerEnter={(event) => event.pointerType === "mouse" && onSelect(food)}>
      <button
        type="button"
        onFocus={() => onSelect(food)}
        // Stays focusable, unlike with `disabled`, while the parrot chews.
        aria-disabled={unavailable}
        onPointerDown={(event) => {
          dragged.current = false;
          if (event.button !== 0 || unavailable) return;
          press.current = { x: event.clientX, y: event.clientY, dragging: false };
          // From the start: a quick mouse is out of the card by its first move.
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClick={() => {
          // The end of a drag is a click too.
          if (dragged.current) dragged.current = false;
          else if (!unavailable) onServe(food);
        }}
        className={cn(
          cardStyle,
          focusRing,
          // Phones scroll the row sideways and drag food upwards.
          "w-full touch-pan-y select-none compact:touch-pan-x compact:px-1",
          selected && "border-primary",
          unavailable ? "cursor-default opacity-55" : "cursor-grab hover:brightness-110",
        )}
      >
        <FoodIcon food={food.id} className={cn("size-14 compact:size-11", from && "opacity-30")} />
        <span className="max-w-full truncate text-sm font-semibold compact:text-[0.6875rem] compact:tracking-tight">{food.name}</span>
        <span
          className={cn(
            "text-xs font-bold compact:text-[0.6875rem]",
            richness.color,
          )}
        >
          {gain > 0 ? `+${gain} peso` : richness.label}
        </span>
        <Price price={food.price} missing={missing} />
        {from &&
          createPortal(
            <div ref={ghost} className="pointer-events-none fixed top-0 left-0 z-50" style={{ translate: `${from.x}px ${from.y}px` }}>
              <FoodIcon food={food.id} className="size-18 -translate-1/2 drop-shadow-lg" />
            </div>,
            document.body,
          )}
      </button>
      <button
        type="button"
        title="Informação nutricional"
        aria-label={`Informação nutricional: ${food.name}`}
        onClick={() => {
          onSelect(food);
          usePreferences.setState({ petFacts: true });
        }}
        className={cn(focusRing, "absolute top-0 right-0 grid size-8 place-items-center rounded-full text-muted-foreground hover:text-foreground")}
      >
        <Info className="size-4" />
      </button>
    </div>
  );
}

/** What is in a food and what it does to the parrot. Folds into its first line. */
function Facts({ food }: { food: Food }) {
  const richness = RICHNESS[richnessOf(food)];
  const open = usePreferences((s) => s.petFacts);
  const details = useId();
  return (
    <section aria-label={`Informação nutricional: ${food.name}`} aria-live="polite" className="sticky top-0 z-10 rounded-2xl bg-secondary compact:static compact:order-last">
      <button
        type="button"
        title={open ? "Ocultar informações" : "Mostrar informações"}
        aria-expanded={open}
        aria-controls={details}
        onClick={() => usePreferences.setState({ petFacts: !open })}
        className={cn(focusRing, "flex min-h-10 w-full items-center gap-2 rounded-2xl px-4 py-2 text-left text-sm compact:px-3 compact:text-xs")}
      >
        <span className="min-w-0 flex-1 truncate">
          <span className="font-bold">{food.name}</span>{" "}
          <span className={cn("font-bold", richness.color)}>{richness.label}</span>
          <span className="text-muted-foreground"> · {richness.text}</span>
        </span>
        {open && <span className="shrink-0 text-xs text-muted-foreground">em cerca de 100 g</span>}
        <ChevronDown
          className={cn("size-5 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none", open && "rotate-180")}
          aria-hidden
        />
      </button>
      <div
        id={details}
        inert={!open}
        className={cn("grid transition-[grid-template-rows] duration-200 motion-reduce:transition-none", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}
      >
        <dl className="grid grid-cols-5 gap-2 overflow-hidden px-4 compact:gap-1 compact:px-3">
          {NUTRIENTS.map(({ key, label, unit }) => (
            <div key={key} className="min-w-0 pb-2.5">
              <dt className="truncate text-xs text-muted-foreground compact:text-[0.6875rem] compact:tracking-tight">{label}</dt>
              <dd className="text-sm font-bold whitespace-nowrap tabular-nums compact:text-xs">
                {food.nutrition[key].toLocaleString("pt-BR")} {unit}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function Foods(props: { onServe: (food: Food) => void; onDrag: (food: Food | null) => void }) {
  const [selected, setSelected] = useState<Food>(FOODS[0]);
  const eating = usePet((s) => isMeal(s.reaction));
  const asleep = useCare((s) => s.asleep);
  return (
    <div className="flex flex-col gap-4 compact:gap-2">
      <Facts food={selected} />
      <div className="space-y-4 compact:flex compact:gap-5 compact:space-y-0 compact:overflow-x-auto compact:pt-0.5 compact:pb-2">
        {FOOD_GROUPS.map(({ value, label }) => (
          <section key={value} aria-label={label} className="compact:shrink-0">
            <h2 className="mb-2 text-sm font-bold compact:mb-1">{label}</h2>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-3 compact:flex compact:gap-2">
              {FOODS.filter((food) => food.group === value).map((food) => (
                <FoodCard
                  key={food.id}
                  food={food}
                  waiting={eating || asleep}
                  selected={food === selected}
                  onSelect={setSelected}
                  onServe={props.onServe}
                  onDrag={props.onDrag}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

const Picture = memo(function Picture({ slot, id, crop }: { slot: Slot; id: string; crop: string }) {
  return (
    <span className="pet-thumb block size-18 compact:size-15" aria-hidden>
      <Parrot look={slot === "pocket" ? STOWED : STILL} outfit={{ ...PLAIN, [slot]: id }} crop={crop} />
    </span>
  );
});

function ItemCard(props: { slot: Slot; item: Item; crop: string }) {
  const { slot, item, crop } = props;
  const worn = useCare((s) => itemOf(slot, s.outfit[slot]).id === item.id);
  const owned = useCare((s) => owns(s.owned, slot, item));
  const trying = useCare((s) => s.trial?.slot === slot && s.trial.id === item.id);
  const missing = useCare((s) => Math.max(0, item.price - s.seeds));

  return (
    <button
      type="button"
      aria-pressed={worn || trying}
      onClick={() => {
        if (!owned) return tryOn(trying ? null : { slot, id: item.id });
        putOn(slot, item.id);
        if (!worn) react({ kind: "admire" });
      }}
      className={cn(
        cardStyle,
        focusRing,
        "hover:brightness-110",
        item.price >= SPECIAL && "bg-linear-to-b from-amber-300/45 to-secondary",
        worn && "border-emerald-500",
        trying && "border-primary",
      )}
    >
      {worn && (
        <span className="absolute -top-1.5 -right-1.5 grid size-6 place-items-center rounded-full bg-emerald-400 text-emerald-950" aria-hidden>
          <Check className="size-4" strokeWidth={3} />
        </span>
      )}
      <Picture slot={slot} id={item.id} crop={crop} />
      {/* Two lines for the long ones, such as "Gravata-borboleta". */}
      <span className="flex h-8 max-w-full items-center text-xs leading-tight font-semibold hyphens-auto [overflow-wrap:anywhere]">
        {item.name}
      </span>
      {owned ? (
        <span className={cn("grid h-6 place-items-center rounded-full px-3 text-xs font-bold", worn ? "text-emerald-700 dark:text-emerald-400" : "bg-foreground/10")}>
          {worn ? "Em uso" : "Usar"}
        </span>
      ) : (
        <Price price={item.price} missing={missing} />
      )}
    </button>
  );
}

const gridStyle =
  "grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-3 compact:grid-cols-[repeat(auto-fill,minmax(5.75rem,1fr))] compact:gap-2.5";

function Tray(props: { onServe: (food: Food) => void; onDrag: (food: Food | null) => void }) {
  const [tab, setTab] = useState<Tab>("food");
  return (
    <div className="relative z-10 -mt-4 flex min-h-0 min-w-0 flex-1 flex-col rounded-t-3xl bg-card compact:bg-background rail:mt-0 rail:-ml-4 rail:rounded-none rail:rounded-l-3xl">
      <div role="group" aria-label="O que fazer" className="grid shrink-0 grid-cols-4 gap-2 px-5 pt-4 pb-3 compact:px-3 rail:pt-2 rail:pb-2">
        {TABS.map(({ value, label, icon: Icon }) => {
          const active = value === tab;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setTab(value);
                tryOn(null);
              }}
              className={cn(
                focusRing,
                "game-press mb-1 flex h-12 min-w-0 items-center justify-center gap-2 rounded-2xl text-sm font-bold compact:flex-col compact:gap-0.5 compact:text-xs rail:h-10 rail:flex-row rail:gap-1.5",
                active
                  ? "bg-primary text-primary-foreground [--edge:color-mix(in_oklab,var(--primary),black_35%)]"
                  : "bg-secondary text-muted-foreground [--edge:color-mix(in_oklab,var(--secondary),black_28%)] hover:text-foreground",
              )}
            >
              <Icon className="size-5 shrink-0 compact:size-4.5" aria-hidden />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>
      <div key={tab} className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 pt-2 pb-6 compact:px-3 compact:pb-4">
        {tab === "food" ? (
          <Foods onServe={props.onServe} onDrag={props.onDrag} />
        ) : (
          GROUPS[tab].map(({ slot, label, crop }) => (
            <section key={slot} aria-label={label}>
              {GROUPS[tab].length > 1 && <h2 className="mb-2 text-sm font-bold">{label}</h2>}
              <div className={gridStyle}>
                {WARDROBE[slot].map((item) => (
                  <ItemCard key={item.id} slot={slot} item={item} crop={crop} />
                ))}
              </div>
            </section>
          ))
        )}
      </div>
    </div>
  );
}

export function PetView() {
  const [notice, setNotice] = useState("");
  const [gain, setGain] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const shown = usePreferences((s) => s.pet);
  const ready = usePet((s) => s.ready);
  const condition = useCondition();
  const trying = useCare((s) => s.trial !== null);
  const asleep = useSleeping();

  // Leaving undoes what was only being tried on.
  useEffect(() => () => tryOn(null), []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (!gain) return;
    const timer = setTimeout(() => setGain(null), GAIN_MS);
    return () => clearTimeout(timer);
  }, [gain]);

  const onDrag = useCallback((food: Food | null) => setDragging(food !== null), []);
  const onPluck = useCallback(() => setNotice(`Ai! ${useCare.getState().name} odeia que puxem o rabo`), []);
  const onServe = useCallback((food: Food) => {
    if (useCare.getState().asleep) return;
    const before = useCare.getState();
    const ate = serve(food);
    const { name, weight } = useCare.getState();
    if (!ate) return setNotice(`${name} não aguenta mais nada`);
    if (weight > before.weight) {
      setNotice(excessOf(before, food) > 0 ? `${name} comeu demais e engordou` : "Gordurosa! Engordou um pouco");
      setGain(Date.now());
    } else setNotice(conditionOf(before.satiety) === "sick" ? `${name} ficou bom!` : "Nham!");
  }, []);

  if (!shown) {
    return (
      <Scene className="min-h-0 flex-1">
        <div className="absolute inset-x-0 top-[22%] flex flex-col items-center gap-5 px-6 text-center">
          <p className={cn(plate, "px-4 py-2 text-sm font-medium")}>Seu papagaio está fora. Enquanto isso ele não sente fome.</p>
          <Button size="lg" onClick={() => usePreferences.setState({ pet: true })}>
            <HandHeart /> Chamar de volta
          </Button>
        </div>
      </Scene>
    );
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col rail:flex-row">
      <Scene
        sick={condition === "sick"}
        night={asleep}
        bird={ready && <Bird onPluck={onPluck} />}
        className="h-[56%] shrink-0 compact:h-[54%] rail:h-full rail:w-[42%]"
      >
        {dragging && <div aria-hidden className="pointer-events-none absolute inset-1 bottom-5 rounded-2xl border-4 border-dashed border-emerald-400 rail:right-5 rail:bottom-1" />}
        <div className="absolute inset-x-4 top-4 flex items-start justify-between gap-3 compact:inset-x-3 compact:top-3 rail:right-7">
          <div className={cn(plate, "min-w-0 px-3 pt-1 pb-2.5 compact:pt-0 compact:pb-2")}>
            <Name />
            <Appetites />
            <Joy />
            <Stamina />
            <Fatness />
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2">
            <Purse onAsk={() => setNotice("1 minuto de música = 1 semente")} />
            <BedButton onRefused={setNotice} />
          </div>
        </div>
        {gain && (
          <span key={gain} aria-hidden className="pet-gain top-[34%] left-[62%] text-3xl font-black text-orange-300 [text-shadow:0_2px_0_#7c2d12,0_0_6px_#7c2d12]">
            +peso
          </span>
        )}
        <div className="absolute inset-x-3 bottom-7 flex justify-center compact:bottom-6 rail:right-7 rail:bottom-2">
          {trying && !dragging ? <Offer onBought={setNotice} /> : <Hint notice={notice} dragging={dragging} />}
        </div>
      </Scene>
      <Tray onServe={onServe} onDrag={onDrag} />
    </div>
  );
}
