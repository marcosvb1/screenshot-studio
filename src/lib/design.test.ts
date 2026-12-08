import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  canvasSize,
  designSettings,
  resetSettings,
} from "./design";

describe("design settings", () => {
  it("accept the defaults and refuse what the editor can't make", () => {
    expect(designSettings.parse(DEFAULT_SETTINGS)).toEqual(DEFAULT_SETTINGS);
    expect(() =>
      designSettings.parse({ ...DEFAULT_SETTINGS, frame: "<script>" }),
    ).toThrow();
    expect(() =>
      designSettings.parse({
        ...DEFAULT_SETTINGS,
        shot: { ...DEFAULT_SETTINGS.shot, scale: 500 },
      }),
    ).toThrow();
  });

  it("reset keeps the canvas size and nothing else", () => {
    const edited = {
      ...DEFAULT_SETTINGS,
      canvas: { preset: "x" as const },
      frame: "dark" as const,
    };
    expect(resetSettings(edited)).toEqual({
      ...DEFAULT_SETTINGS,
      canvas: { preset: "x" },
    });
  });

  it("sizes the canvas to the screenshot or the preset", () => {
    expect(canvasSize("auto", { width: 1200, height: 750 })).toEqual({
      width: 1600,
      height: 1000,
    });
    expect(canvasSize("square", { width: 1200, height: 750 })).toEqual({
      width: 1080,
      height: 1080,
    });
    expect(canvasSize("auto", { width: 9000, height: 3000 })).toEqual({
      width: 6000,
      height: 2000,
    });
  });
});
