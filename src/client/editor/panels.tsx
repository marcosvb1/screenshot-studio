import { useEffect, useRef } from "react";
import { ImageUp, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { Button } from "@/client/components/ui/button";
import { Input } from "@/client/components/ui/input";
import { Label } from "@/client/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/client/components/ui/select";
import { Switch } from "@/client/components/ui/switch";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/client/components/ui/tabs";
import {
  BACKGROUND_IMAGES,
  DEFAULT_FILTERS,
  DEFAULT_SHOT,
  EMOJI_CATEGORIES,
  FONTS,
  GRADIENTS,
  SOLID_SWATCHES,
  STICKERS,
  type DesignSettings,
  type Item,
  type StickerId,
} from "@/lib/design";
import { ColorField, Choice, Group, NumberSlider } from "./controls";
import { updateItem, withSettings, type Doc, type DocChange } from "./model";
import { drawSticker } from "./stickers";

interface PanelProps {
  doc: Doc;
  change: (fn: DocChange, key?: string) => void;
  preview: (fn: DocChange) => void;
  commit: () => void;
}

type Settings = DesignSettings;

/** A NumberSlider bound to one numeric setting. */
function SettingSlider({
  doc,
  change,
  preview,
  commit,
  testId,
  get,
  set,
  ...rest
}: PanelProps & {
  label: string;
  testId: string;
  min: number;
  max: number;
  unit?: string;
  get: (s: Settings) => number;
  set: (s: Settings, value: number) => Settings;
}) {
  return (
    <NumberSlider
      {...rest}
      testId={testId}
      value={get(doc.settings)}
      onPreview={(value) => preview(withSettings((s) => set(s, value)))}
      onChange={(value) =>
        change(
          withSettings((s) => set(s, value)),
          testId,
        )
      }
      onCommit={commit}
    />
  );
}

export function ScreenshotPanel(props: PanelProps & { onReplace: () => void }) {
  const { doc, change } = props;
  const shot = doc.settings.shot;
  const setShot = (part: Partial<Settings["shot"]>) => (s: Settings) => ({
    ...s,
    shot: { ...s.shot, ...part },
  });
  return (
    <div className="space-y-6">
      <Button
        variant="outline"
        size="sm"
        className="w-full"
        onClick={props.onReplace}
      >
        <ImageUp aria-hidden />
        {doc.screenshot ? "Replace screenshot" : "Choose screenshot"}
      </Button>
      <Group
        title="Placement"
        action={
          <Button
            variant="ghost"
            size="sm"
            data-testid="reset-screenshot"
            onClick={() => change(withSettings(setShot(DEFAULT_SHOT)))}
          >
            <RotateCcw aria-hidden />
            Reset
          </Button>
        }
      >
        <SettingSlider
          {...props}
          label="Size"
          testId="shot-scale"
          min={10}
          max={100}
          unit="%"
          get={(s) => s.shot.scale}
          set={(s, v) => setShot({ scale: v })(s)}
        />
        <SettingSlider
          {...props}
          label="Corner roundness"
          testId="shot-radius"
          min={0}
          max={200}
          unit="px"
          get={(s) => s.shot.radius}
          set={(s, v) => setShot({ radius: v })(s)}
        />
        <SettingSlider
          {...props}
          label="Horizontal offset"
          testId="shot-offset-x"
          min={-50}
          max={50}
          unit="%"
          get={(s) => s.shot.offsetX}
          set={(s, v) => setShot({ offsetX: v })(s)}
        />
        <SettingSlider
          {...props}
          label="Vertical offset"
          testId="shot-offset-y"
          min={-50}
          max={50}
          unit="%"
          get={(s) => s.shot.offsetY}
          set={(s, v) => setShot({ offsetY: v })(s)}
        />
        <Choice
          label="Shadow"
          value={shot.shadow}
          onChange={(shadow) => change(withSettings(setShot({ shadow })))}
          options={(["none", "light", "medium", "heavy"] as const).map(
            (value) => ({
              value,
              label: value[0]!.toUpperCase() + value.slice(1),
              testId: `shadow-${value}`,
            }),
          )}
        />
      </Group>
    </div>
  );
}

export function BackgroundPanel(props: PanelProps & { onUpload: () => void }) {
  const { doc, change } = props;
  const bg = doc.settings.background;
  const setBg = (part: Partial<Settings["background"]>) =>
    withSettings((s) => ({ ...s, background: { ...s.background, ...part } }));
  const filter = (
    label: string,
    key: keyof typeof DEFAULT_FILTERS,
    max: number,
    unit: string,
  ) => (
    <SettingSlider
      {...props}
      key={key}
      label={label}
      testId={`bg-${key}`}
      min={0}
      max={max}
      unit={unit}
      get={(s) => s.background[key]}
      set={(s, v) => ({ ...s, background: { ...s.background, [key]: v } })}
    />
  );
  return (
    <div className="space-y-6">
      <Group title="Fill">
        <Choice
          label="Kind"
          value={bg.kind}
          onChange={(kind) => change(setBg({ kind }))}
          options={[
            { value: "solid", label: "Colour", testId: "bg-solid" },
            { value: "gradient", label: "Gradient", testId: "bg-gradient" },
            { value: "image", label: "Picture", testId: "bg-image" },
            { value: "upload", label: "Upload", testId: "bg-upload" },
            { value: "transparent", label: "None", testId: "bg-transparent" },
          ]}
        />
        {bg.kind === "solid" ? (
          <div className="space-y-3">
            <div className="grid grid-cols-8 gap-1.5">
              {SOLID_SWATCHES.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={color}
                  aria-pressed={bg.color === color}
                  onClick={() => change(setBg({ color }))}
                  className="aspect-square rounded-md border border-border aria-pressed:ring-2 aria-pressed:ring-ring"
                  style={{ background: color }}
                />
              ))}
            </div>
            <ColorField
              label="Custom colour"
              testId="bg-color"
              value={bg.color}
              onChange={(color) => change(setBg({ color }), "bg-color")}
            />
          </div>
        ) : null}
        {bg.kind === "gradient" ? (
          <div className="grid grid-cols-4 gap-1.5">
            {GRADIENTS.map((gradient) => (
              <button
                key={gradient.id}
                type="button"
                data-testid={`gradient-${gradient.id}`}
                aria-label={gradient.label}
                aria-pressed={bg.gradient === gradient.id}
                onClick={() => change(setBg({ gradient: gradient.id }))}
                className="aspect-square rounded-md border border-border aria-pressed:ring-2 aria-pressed:ring-ring"
                style={{
                  backgroundImage: `linear-gradient(${gradient.angle}deg, ${gradient.stops.join(", ")})`,
                }}
              />
            ))}
          </div>
        ) : null}
        {bg.kind === "image" ? (
          <div className="grid grid-cols-2 gap-1.5">
            {BACKGROUND_IMAGES.map((image) => (
              <button
                key={image.id}
                type="button"
                data-testid={`bg-image-${image.id}`}
                aria-label={image.label}
                aria-pressed={bg.image === image.id}
                onClick={() => change(setBg({ image: image.id }))}
                className="overflow-hidden rounded-md border border-border aria-pressed:ring-2 aria-pressed:ring-ring"
              >
                <img
                  src={`/backgrounds/${image.id}.svg`}
                  alt=""
                  className="aspect-[16/10] w-full object-cover"
                />
              </button>
            ))}
          </div>
        ) : null}
        {bg.kind === "upload" ? (
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={props.onUpload}
          >
            <ImageUp aria-hidden />
            {doc.background ? "Replace image" : "Choose image"}
          </Button>
        ) : null}
      </Group>
      {bg.kind !== "transparent" ? (
        <Group
          title="Filters"
          action={
            <Button
              variant="ghost"
              size="sm"
              data-testid="reset-background-filters"
              onClick={() => change(setBg(DEFAULT_FILTERS))}
            >
              <RotateCcw aria-hidden />
              Reset
            </Button>
          }
        >
          {filter("Opacity", "opacity", 100, "%")}
          {filter("Brightness", "brightness", 200, "%")}
          {filter("Saturation", "saturation", 200, "%")}
          {filter("Grayscale", "grayscale", 100, "%")}
          {filter("Blur", "blur", 100, "px")}
        </Group>
      ) : null}
      <Choice
        label="Frame"
        value={doc.settings.frame}
        onChange={(frame) => change(withSettings((s) => ({ ...s, frame })))}
        options={[
          { value: "none", label: "None", testId: "frame-none" },
          {
            value: "light",
            label: "Light",
            testId: "frame-light",
            title: "Light window",
          },
          {
            value: "dark",
            label: "Dark",
            testId: "frame-dark",
            title: "Dark window",
          },
          { value: "browser", label: "Browser", testId: "frame-browser" },
        ]}
      />
    </div>
  );
}

export interface Brush {
  tool: "brush" | "eraser";
  color: string;
  size: number;
}

export function DrawPanel({
  doc,
  change,
  brush,
  setBrush,
}: PanelProps & { brush: Brush; setBrush: (brush: Brush) => void }) {
  return (
    <div className="space-y-6">
      <Choice
        label="Tool"
        value={brush.tool}
        onChange={(tool) => setBrush({ ...brush, tool })}
        options={[
          { value: "brush", label: "Brush", testId: "tool-brush" },
          { value: "eraser", label: "Eraser", testId: "tool-eraser" },
        ]}
      />
      <ColorField
        label="Colour"
        testId="brush-color"
        value={brush.color}
        onChange={(color) => setBrush({ ...brush, color })}
      />
      <NumberSlider
        label="Brush size"
        testId="brush-size"
        value={brush.size}
        min={1}
        max={100}
        unit="px"
        onPreview={(size) => setBrush({ ...brush, size })}
        onChange={(size) => setBrush({ ...brush, size })}
        onCommit={() => {}}
      />
      <Button
        variant="outline"
        size="sm"
        className="w-full"
        data-testid="clear-drawing"
        disabled={doc.settings.drawing.length === 0}
        onClick={() => change(withSettings((s) => ({ ...s, drawing: [] })))}
      >
        <Trash2 aria-hidden />
        Clear drawing
      </Button>
    </div>
  );
}

interface ItemPanelProps extends PanelProps {
  selected: Item | null;
  select: (id: string | null) => void;
  add: (item: Omit<Item, "id" | "x" | "y" | "size">) => void;
}

export function TextPanel(props: ItemPanelProps) {
  return (
    <div className="space-y-6">
      <Button
        size="sm"
        className="w-full"
        data-testid="add-text"
        onClick={() =>
          props.add({
            kind: "text",
            text: "Your headline",
            font: "sans",
            color: "#111827",
          })
        }
      >
        <Plus aria-hidden />
        Add text
      </Button>
      <SelectedItem {...props} />
      <Layers {...props} />
    </div>
  );
}

export function StickersPanel(props: ItemPanelProps) {
  return (
    <div className="space-y-6">
      <Group title="Emojis">
        <Tabs defaultValue={EMOJI_CATEGORIES[0].id}>
          <TabsList className="w-full">
            {EMOJI_CATEGORIES.map((category) => (
              <TabsTrigger
                key={category.id}
                value={category.id}
                className="text-xs"
              >
                {category.label}
              </TabsTrigger>
            ))}
          </TabsList>
          {EMOJI_CATEGORIES.map((category) => (
            <TabsContent
              key={category.id}
              value={category.id}
              className="grid grid-cols-5 gap-1 pt-2"
            >
              {category.emoji.map((emoji) => (
                <Button
                  key={emoji}
                  variant="ghost"
                  size="icon"
                  data-testid="emoji"
                  aria-label={emoji}
                  className="text-xl"
                  onClick={() => props.add({ kind: "emoji", emoji })}
                >
                  {emoji}
                </Button>
              ))}
            </TabsContent>
          ))}
        </Tabs>
      </Group>
      <Group title="Stickers">
        <div className="grid grid-cols-4 gap-1.5">
          {STICKERS.map((sticker) => (
            <button
              key={sticker.id}
              type="button"
              data-testid={`sticker-${sticker.id}`}
              aria-label={sticker.label}
              title={sticker.label}
              onClick={() =>
                props.add({ kind: "sticker", sticker: sticker.id })
              }
              className="flex aspect-square items-center justify-center rounded-md border border-border bg-muted/40 hover:bg-muted"
            >
              <StickerPreview id={sticker.id} />
            </button>
          ))}
        </div>
      </Group>
      <SelectedItem {...props} />
      <Layers {...props} />
    </div>
  );
}

function StickerPreview({ id }: { id: StickerId }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const g = canvas?.getContext("2d");
    if (!canvas || !g) return;
    g.clearRect(0, 0, canvas.width, canvas.height);
    drawSticker(g, id, 32, 32, 52);
  }, [id]);
  return (
    <canvas ref={ref} width={64} height={64} className="size-10" aria-hidden />
  );
}

function itemLabel(item: Item) {
  if (item.kind === "text") return item.text?.trim() || "Text";
  if (item.kind === "emoji") return item.emoji ?? "Emoji";
  return (
    STICKERS.find((sticker) => sticker.id === item.sticker)?.label ?? "Sticker"
  );
}

function SelectedItem({
  doc,
  change,
  preview,
  commit,
  selected,
  select,
}: ItemPanelProps) {
  if (!selected) return null;
  const set = (part: Partial<Item>, key?: string) =>
    change(updateItem(selected.id, part), key && `${key}-${selected.id}`);
  const remove = () => {
    change((d) => ({
      ...d,
      settings: {
        ...d.settings,
        items: d.settings.items.filter((item) => item.id !== selected.id),
      },
    }));
    select(null);
  };
  const size = (
    <NumberSlider
      label="Size"
      testId={selected.kind === "text" ? "text-size" : "item-size"}
      value={selected.size}
      min={8}
      max={selected.kind === "text" ? 400 : 1000}
      unit="px"
      onPreview={(value) => preview(updateItem(selected.id, { size: value }))}
      onChange={(value) => set({ size: value }, "size")}
      onCommit={commit}
    />
  );
  return (
    <Group
      title={selected.kind === "text" ? "Selected text" : "Selected item"}
      action={
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Done"
          data-testid="deselect"
          onClick={() => select(null)}
        >
          <X aria-hidden />
        </Button>
      }
    >
      {selected.kind === "text" ? (
        <>
          <div className="space-y-1.5">
            <Label
              htmlFor="text-content"
              className="text-xs font-normal text-muted-foreground"
            >
              Text
            </Label>
            <Input
              id="text-content"
              data-testid="text-content"
              value={selected.text ?? ""}
              maxLength={500}
              onChange={(event) => set({ text: event.target.value }, "text")}
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <Label className="text-xs font-normal text-muted-foreground">
              Font
            </Label>
            <Select
              items={FONTS.map((font) => ({
                value: font.id,
                label: font.label,
              }))}
              value={selected.font ?? "sans"}
              onValueChange={(font) => {
                if (font) set({ font });
              }}
            >
              <SelectTrigger
                size="sm"
                data-testid="text-font"
                aria-label="Font"
                className="w-36"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FONTS.map((font) => (
                  <SelectItem key={font.id} value={font.id}>
                    {font.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {size}
          <ColorField
            label="Colour"
            testId="text-color"
            value={selected.color ?? "#111827"}
            onChange={(color) => set({ color }, "color")}
          />
        </>
      ) : (
        size
      )}
      <Button
        variant="outline"
        size="sm"
        className="w-full"
        data-testid="remove-item"
        onClick={remove}
      >
        <Trash2 aria-hidden />
        Remove
      </Button>
    </Group>
  );
}

function Layers({ doc, change, selected, select }: ItemPanelProps) {
  const { items, show } = doc.settings;
  const toggle = (
    kind: keyof Settings["show"],
    testId: string,
    label: string,
  ) => (
    <Label className="flex items-center justify-between gap-2 text-xs font-normal text-muted-foreground">
      {label}
      <Switch
        data-testid={testId}
        checked={show[kind]}
        onCheckedChange={(checked) =>
          change(
            withSettings((s) => ({
              ...s,
              show: { ...s.show, [kind]: checked },
            })),
          )
        }
      />
    </Label>
  );
  return (
    <Group title="On the canvas">
      {items.length === 0 ? (
        <p className="text-xs text-muted-foreground">Nothing added yet.</p>
      ) : (
        <ul className="space-y-1">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                data-testid="item-row"
                aria-pressed={selected?.id === item.id}
                onClick={() => select(item.id)}
                className="w-full truncate rounded-md border border-border px-2.5 py-1.5 text-left text-sm hover:bg-muted aria-pressed:border-primary aria-pressed:bg-primary/10"
              >
                {itemLabel(item)}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="space-y-2">
        {toggle("text", "show-text", "Show text")}
        {toggle("emoji", "show-emoji", "Show emojis")}
        {toggle("sticker", "show-stickers", "Show stickers")}
      </div>
    </Group>
  );
}
