import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
} from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  ClipboardCopy,
  Download,
  ImageUp,
  Redo2,
  RotateCcw,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/client/components/PageHeader";
import { Button } from "@/client/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/client/components/ui/dropdown-menu";
import { Input } from "@/client/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/client/components/ui/select";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/client/components/ui/tabs";
import {
  CANVAS_PRESETS,
  DEFAULT_SETTINGS,
  TITLE_MAX,
  resetSettings,
  type CanvasPresetId,
  type Item,
} from "@/lib/design";
import type { Design } from "@/server/designs";
import { saveDesign } from "@/serverFunctions/designs";
import { historyReducer, startHistory, type History } from "./history";
import {
  newItemId,
  updateItem,
  withSettings,
  type Doc,
  type DocChange,
} from "./model";
import {
  BackgroundPanel,
  DrawPanel,
  ScreenshotPanel,
  StickersPanel,
  TextPanel,
  type Brush,
} from "./panels";
import {
  exportBlob,
  isShown,
  itemBounds,
  renderDesign,
  sizeOf,
} from "./render";
import { useImage } from "./useImage";

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
const FORMATS = [
  { label: "PNG", type: "image/png", ext: "png" },
  { label: "JPG", type: "image/jpeg", ext: "jpg" },
  { label: "WEBP", type: "image/webp", ext: "webp" },
] as const;

interface Persisted {
  doc: Doc;
  title: string;
}

// A new design's editor hands its state to the saved design's editor, so
// the first save keeps the undo history.
let handoff: {
  id: string;
  history: History<Doc>;
  blobs: Map<string, Blob>;
  saved: Persisted;
  tab: string;
} | null = null;

function docOf(design: Design | null): Doc {
  return design
    ? {
        settings: design.settings,
        screenshot: design.screenshotUrl,
        background: design.backgroundUrl,
      }
    : { settings: DEFAULT_SETTINGS, screenshot: null, background: null };
}

export function Editor({ design }: { design: Design | null }) {
  const navigate = useNavigate();
  const [initial] = useState(() => {
    const taken = design && handoff?.id === design.id ? handoff : null;
    handoff = null;
    if (taken) return taken;
    const doc = docOf(design);
    return {
      id: design?.id ?? null,
      history: startHistory(doc),
      blobs: new Map<string, Blob>(),
      saved: design ? { doc, title: design.title } : null,
      tab: "screenshot",
    };
  });
  const designId = initial.id;
  const [history, dispatch] = useReducer(historyReducer<Doc>, initial.history);
  const doc = history.present;
  const blobs = useRef(initial.blobs);
  const [saved, setSaved] = useState<Persisted | null>(initial.saved);
  const [title, setTitle] = useState(saved?.title ?? "Untitled design");
  const [tab, setTab] = useState(initial.tab);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [brush, setBrush] = useState<Brush>({
    tool: "brush",
    color: "#ef4444",
    size: 12,
  });
  const [saving, setSaving] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const screenshotInput = useRef<HTMLInputElement>(null);
  const backgroundInput = useRef<HTMLInputElement>(null);

  const bg = doc.settings.background;
  const screenshot = useImage(doc.screenshot);
  const background = useImage(
    bg.kind === "image"
      ? `/backgrounds/${bg.image}.svg`
      : bg.kind === "upload"
        ? doc.background
        : null,
  );
  const images = { screenshot, background };
  const { width: W, height: H } = sizeOf(doc.settings, images);
  const ready = Boolean(doc.screenshot && screenshot);

  const change = useCallback(
    (fn: DocChange, key?: string) =>
      dispatch({ type: "change", next: fn, key, now: Date.now() }),
    [],
  );
  const preview = useCallback(
    (fn: DocChange) => dispatch({ type: "preview", next: fn }),
    [],
  );
  const commit = useCallback(() => dispatch({ type: "commit" }), []);

  useLayoutEffect(() => {
    if (canvasRef.current)
      renderDesign(canvasRef.current, doc.settings, { screenshot, background });
  }, [doc.settings, screenshot, background]);

  const selected =
    doc.settings.items.find((item) => item.id === selectedId) ?? null;

  // Files: the screenshot from the picker, a drop or a paste; the background from its picker.
  const takeImage = useCallback((file: File | undefined | null) => {
    if (!file) return null;
    if (!IMAGE_TYPES.includes(file.type)) {
      toast.error("Use a PNG, JPG, WEBP or GIF image.");
      return null;
    }
    const src = URL.createObjectURL(file);
    blobs.current.set(src, file);
    return src;
  }, []);
  const importScreenshot = useCallback(
    (file: File | undefined | null) => {
      const src = takeImage(file);
      if (src) change((d) => ({ ...d, screenshot: src }));
    },
    [change, takeImage],
  );

  useEffect(() => {
    function onPaste(event: ClipboardEvent) {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        target !== document.body &&
        target.closest?.("input, textarea, [contenteditable=true]")
      )
        return;
      const file = [...(event.clipboardData?.files ?? [])].find((f) =>
        f.type.startsWith("image/"),
      );
      if (!file) return;
      event.preventDefault();
      importScreenshot(file);
    }
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable=true]")) return;
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "z")
        return;
      event.preventDefault();
      dispatch({ type: event.shiftKey ? "redo" : "undo" });
    }
    window.addEventListener("paste", onPaste);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("paste", onPaste);
      window.removeEventListener("keydown", onKey);
    };
  }, [importScreenshot]);

  // Pointer work on the canvas: drawing on the Draw tab, moving items elsewhere.
  const drag = useRef<
    | { kind: "stroke" }
    | { kind: "move"; id: string; dx: number; dy: number }
    | null
  >(null);
  function toCanvas(event: React.PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width,
      y: (event.clientY - rect.top) / rect.height,
    };
  }
  function onPointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas || event.button !== 0) return;
    const p = toCanvas(event);
    if (tab === "draw") {
      canvas.setPointerCapture(event.pointerId);
      drag.current = { kind: "stroke" };
      const stroke = {
        color: brush.color,
        size: brush.size,
        erase: brush.tool === "eraser",
        points: [p.x, p.y],
      };
      preview(withSettings((s) => ({ ...s, drawing: [...s.drawing, stroke] })));
      return;
    }
    const g = canvas.getContext("2d")!;
    const hit = [...doc.settings.items].reverse().find((item) => {
      if (!isShown(doc.settings, item)) return false;
      const b = itemBounds(g, item, W, H);
      return (
        p.x * W >= b.x &&
        p.x * W <= b.x + b.w &&
        p.y * H >= b.y &&
        p.y * H <= b.y + b.h
      );
    });
    if (!hit) {
      setSelectedId(null);
      return;
    }
    canvas.setPointerCapture(event.pointerId);
    setSelectedId(hit.id);
    if (tab !== "text" && tab !== "stickers")
      setTab(hit.kind === "text" ? "text" : "stickers");
    drag.current = {
      kind: "move",
      id: hit.id,
      dx: p.x - hit.x,
      dy: p.y - hit.y,
    };
  }
  function onPointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    const current = drag.current;
    if (!current) return;
    const p = toCanvas(event);
    if (current.kind === "stroke") {
      preview(
        withSettings((s) => {
          const last = s.drawing.at(-1);
          if (!last) return s;
          return {
            ...s,
            drawing: [
              ...s.drawing.slice(0, -1),
              { ...last, points: [...last.points, p.x, p.y] },
            ],
          };
        }),
      );
    } else {
      preview(
        updateItem(current.id, { x: p.x - current.dx, y: p.y - current.dy }),
      );
    }
  }
  function onPointerUp() {
    if (!drag.current) return;
    drag.current = null;
    commit();
  }

  function addItem(part: Omit<Item, "id" | "x" | "y" | "size">) {
    const id = newItemId();
    const unit = Math.min(W, H);
    const place = {
      text: { x: 0.5, y: 0.07, size: Math.round(W * 0.035) },
      emoji: { x: 0.94, y: 0.5, size: Math.round(unit * 0.12) },
      sticker: { x: 0.06, y: 0.5, size: Math.round(unit * 0.12) },
    }[part.kind];
    change(
      withSettings((s) => ({
        ...s,
        items: [...s.items, { ...part, ...place, id }],
      })),
    );
    setSelectedId(id);
  }

  function setPreset(preset: CanvasPresetId) {
    change(withSettings((s) => ({ ...s, canvas: { preset } })));
  }

  async function fileFor(src: string, name: string) {
    const blob = blobs.current.get(src) ?? (await (await fetch(src)).blob());
    return new File([blob], name, { type: blob.type });
  }

  async function save() {
    const canvas = canvasRef.current;
    if (!canvas || !doc.screenshot || saving) return;
    setSaving(true);
    try {
      const form = new FormData();
      const name = title.trim() || "Untitled design";
      if (designId) form.set("id", designId);
      form.set("title", name);
      form.set("settings", JSON.stringify(doc.settings));
      if (doc.screenshot !== saved?.doc.screenshot)
        form.set("screenshot", await fileFor(doc.screenshot, "screenshot"));
      if (doc.background !== (saved?.doc.background ?? null)) {
        if (doc.background)
          form.set("background", await fileFor(doc.background, "background"));
        else form.set("removeBackground", "1");
      }
      const thumbnail = await exportBlob(
        canvas,
        "image/webp",
        Math.min(640, canvas.width),
      );
      form.set(
        "thumbnail",
        new File([thumbnail], "thumbnail", { type: thumbnail.type }),
      );
      const result = await saveDesign({ data: form });
      const persisted = { doc, title: name };
      setSaved(persisted);
      setTitle(name);
      if (!designId) {
        handoff = {
          id: result.id,
          history,
          blobs: blobs.current,
          saved: persisted,
          tab,
        };
        await navigate({
          to: "/designs/$designId",
          params: { designId: result.id },
          replace: true,
        });
      }
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "The design could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  }

  function fileName(ext: string) {
    const slug = title
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    return `${slug || "design"}.${ext}`;
  }

  async function download(format: (typeof FORMATS)[number]) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const blob = await exportBlob(canvas, format.type);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName(format.ext);
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  async function copy() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") {
      toast.error("This browser can't copy images. Use Export instead.");
      return;
    }
    try {
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": exportBlob(canvas, "image/png") }),
      ]);
      toast.success("Copied");
    } catch {
      toast.error("The image could not be copied. Use Export instead.");
    }
  }

  const dirty = !saved || saved.doc !== doc || saved.title !== title;
  const selection =
    selected && isShown(doc.settings, selected) && canvasRef.current
      ? itemBounds(canvasRef.current.getContext("2d")!, selected, W, H)
      : null;

  const panelProps = { doc, change, preview, commit };
  const itemProps = {
    ...panelProps,
    selected,
    select: setSelectedId,
    add: addItem,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          <Input
            aria-label="Title"
            data-testid="design-title-input"
            value={title}
            maxLength={TITLE_MAX}
            onChange={(event) => setTitle(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void save();
            }}
            className="h-10 max-w-md text-xl font-semibold md:text-xl"
          />
        }
        actions={
          <>
            {doc.screenshot ? (
              <span
                data-testid="save-state"
                className="text-sm text-muted-foreground"
              >
                {dirty ? "Unsaved changes" : "Saved"}
              </span>
            ) : null}
            <Button
              variant="ghost"
              size="icon"
              aria-label="Undo"
              data-testid="undo"
              disabled={history.past.length === 0 && !history.base}
              onClick={() => dispatch({ type: "undo" })}
            >
              <Undo2 aria-hidden />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Redo"
              data-testid="redo"
              disabled={history.future.length === 0}
              onClick={() => dispatch({ type: "redo" })}
            >
              <Redo2 aria-hidden />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Reset styling"
              title="Reset styling"
              data-testid="reset"
              onClick={() => {
                setSelectedId(null);
                change((d) => ({
                  ...d,
                  settings: resetSettings(d.settings),
                  background: null,
                }));
              }}
            >
              <RotateCcw aria-hidden />
            </Button>
            <Button
              variant="outline"
              data-testid="copy"
              disabled={!ready}
              onClick={() => void copy()}
            >
              <ClipboardCopy aria-hidden />
              Copy
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="outline"
                    data-testid="export"
                    disabled={!ready}
                  />
                }
              >
                <Download aria-hidden />
                Export
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {FORMATS.map((format) => (
                  <DropdownMenuItem
                    key={format.ext}
                    onClick={() => void download(format)}
                  >
                    {format.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              data-testid="save"
              pending={saving}
              disabled={!doc.screenshot || (!dirty && Boolean(designId))}
              onClick={() => void save()}
            >
              Save
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-3 self-start lg:sticky lg:top-4">
          <Select
            items={CANVAS_PRESETS.map((preset) => ({
              value: preset.id,
              label: preset.label,
            }))}
            value={doc.settings.canvas.preset}
            onValueChange={(preset) => {
              if (preset) setPreset(preset as CanvasPresetId);
            }}
          >
            <SelectTrigger
              size="sm"
              data-testid="canvas-size"
              aria-label="Canvas size"
              className="min-w-48"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CANVAS_PRESETS.map((preset) => (
                <SelectItem key={preset.id} value={preset.id}>
                  {preset.label}
                  {preset.width ? (
                    <span className="text-muted-foreground">
                      {preset.width} × {preset.height}
                    </span>
                  ) : null}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div
            className="flex min-h-72 items-center justify-center rounded-xl border border-border bg-muted p-3 md:p-6"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              importScreenshot(event.dataTransfer.files[0]);
            }}
          >
            <div className="relative">
              <canvas
                ref={canvasRef}
                data-testid="design-canvas"
                data-width={W}
                data-height={H}
                data-ready={ready ? "true" : "false"}
                aria-label="Design preview"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                className={`block h-auto max-h-[65vh] w-auto max-w-full touch-none rounded-sm shadow-sm ${tab === "draw" ? "cursor-crosshair" : ""}`}
              />
              {selection ? (
                <div
                  aria-hidden
                  className="pointer-events-none absolute rounded-sm border-2 border-dashed border-primary"
                  style={{
                    left: `${(selection.x / W) * 100}%`,
                    top: `${(selection.y / H) * 100}%`,
                    width: `${(selection.w / W) * 100}%`,
                    height: `${(selection.h / H) * 100}%`,
                  }}
                />
              ) : null}
              {!doc.screenshot ? (
                <div
                  data-testid="dropzone"
                  className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-sm bg-background/90 p-4 text-center"
                >
                  <ImageUp
                    className="size-8 text-muted-foreground"
                    aria-hidden
                  />
                  <p className="text-sm text-muted-foreground">
                    Drop a screenshot here, paste one, or
                  </p>
                  <Button onClick={() => screenshotInput.current?.click()}>
                    Choose image
                  </Button>
                </div>
              ) : null}
            </div>
          </div>
          <input
            ref={screenshotInput}
            type="file"
            accept={IMAGE_TYPES.join(",")}
            data-testid="screenshot-input"
            className="hidden"
            onChange={(event) => {
              importScreenshot(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
          <input
            ref={backgroundInput}
            type="file"
            accept={IMAGE_TYPES.join(",")}
            data-testid="bg-upload-input"
            className="hidden"
            onChange={(event) => {
              const src = takeImage(event.target.files?.[0]);
              if (src)
                change((d) => ({
                  ...d,
                  background: src,
                  settings: {
                    ...d.settings,
                    background: { ...d.settings.background, kind: "upload" },
                  },
                }));
              event.target.value = "";
            }}
          />
        </div>

        <Tabs
          value={tab}
          onValueChange={(value) => setTab(String(value))}
          className="min-w-0"
        >
          <TabsList className="w-full">
            <TabsTrigger value="screenshot" className="text-xs">
              Screenshot
            </TabsTrigger>
            <TabsTrigger value="background" className="text-xs">
              Background
            </TabsTrigger>
            <TabsTrigger value="draw" className="text-xs">
              Draw
            </TabsTrigger>
            <TabsTrigger value="text" className="text-xs">
              Text
            </TabsTrigger>
            <TabsTrigger value="stickers" className="text-xs">
              Stickers
            </TabsTrigger>
          </TabsList>
          <div className="mt-3 rounded-xl border border-border bg-card p-4">
            <TabsContent value="screenshot">
              <ScreenshotPanel
                {...panelProps}
                onReplace={() => screenshotInput.current?.click()}
              />
            </TabsContent>
            <TabsContent value="background">
              <BackgroundPanel
                {...panelProps}
                onUpload={() => backgroundInput.current?.click()}
              />
            </TabsContent>
            <TabsContent value="draw">
              <DrawPanel {...panelProps} brush={brush} setBrush={setBrush} />
            </TabsContent>
            <TabsContent value="text">
              <TextPanel {...itemProps} />
            </TabsContent>
            <TabsContent value="stickers">
              <StickersPanel {...itemProps} />
            </TabsContent>
          </div>
        </Tabs>
      </div>
    </div>
  );
}
