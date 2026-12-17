import { atom } from "jotai";
import { MOBILE_QUERY } from "@/hooks/useIsMobile";
import { isPalette, prefersLightInk, type Palette } from "@/lib/appearance/colors";

/** 内置配色仍然是自定义主题未覆盖部分的基准。 */
export const PRESET_LABELS = { clarity: "澄明", soft: "柔白", paper: "暖纸" } as const;
/** 跟随系统只决定使用哪一套配色。 */
export const MODE_LABELS = { light: "浅色", dark: "深色", system: "跟随系统" } as const;

/** 内置配色标识。 */
export type AppearancePreset = keyof typeof PRESET_LABELS;
/** 用户选择的明暗模式。 */
export type AppearanceMode = keyof typeof MODE_LABELS;
type Scheme = Exclude<AppearanceMode, "system">;
interface Appearance {
  preset: AppearancePreset;
  mode: AppearanceMode;
  custom?: boolean;
  palettes?: Partial<Record<Scheme, Palette>>;
}

/** 首次使用与恢复默认均沿用原来的澄明浅色，保留可再次选用的自定义配色。 */
export const DEFAULT_APPEARANCE: Appearance = { preset: "clarity", mode: "light" };
const STORAGE_KEY = "nubbi.appearance.v1";

/**
 * @returns 浏览器禁用存储时仅保留当前页面内的选择。
 */
function getStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

const storage = getStorage();

/**
 * @param labels 可用选项及其界面名称。
 * @param value 来自浏览器存储的未知值。
 * @returns 是否为列表自身定义的选项。
 */
function isOption<T extends string>(labels: Record<T, string>, value: unknown): value is T {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(labels, value);
}

/**
 * @returns 当前浏览器保存的有效配色与模式，旧版和受限环境保留澄明浅色。
 */
function readAppearance(): Appearance {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_APPEARANCE;
    const { preset, mode, custom, palettes }: Partial<Record<keyof Appearance, unknown>> =
      JSON.parse(raw);
    if (isOption(PRESET_LABELS, preset) && isOption(MODE_LABELS, mode)) {
      if (palettes && typeof palettes === "object") {
        const { light, dark } = palettes as Partial<Record<Scheme, unknown>>;
        const valid = {
          light: isPalette(light) ? light : undefined,
          dark: isPalette(dark) ? dark : undefined,
        };
        if (valid.light || valid.dark)
          return { preset, mode, custom: custom === true, palettes: valid };
      }
      return { preset, mode };
    }
  } catch {
    // 存储可能被浏览器禁用，或已有记录损坏。
  }
  return DEFAULT_APPEARANCE;
}

const preferenceAtom = atom(readAppearance());
/** 写入受限时明确告知用户本次选择的保留范围。 */
export const temporaryAppearanceAtom = atom(false);

/** 同源页面只订阅一次存储变化，不触发回写。 */
preferenceAtom.onMount = (setPreference) => {
  if (!storage) return;
  /**
   * @param event 存储变化或同源存储清空事件。
   */
  const sync = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    if (event.storageArea === storage) setPreference(readAppearance());
  };
  window.addEventListener("storage", sync);
  return () => window.removeEventListener("storage", sync);
};

/** 用户选项与实际显示分开保存，系统变色和窗口缩放不会覆盖用户选择。 */
export const appearanceAtom = atom(
  (get) => get(preferenceAtom),
  (get, set, change: Partial<Appearance>) => {
    const next = { ...get(preferenceAtom), ...change };
    if (change.preset) next.custom = false;
    set(preferenceAtom, next);
    try {
      storage?.setItem(STORAGE_KEY, JSON.stringify(next));
      set(temporaryAppearanceAtom, !storage);
    } catch {
      // 用户禁止持久化时，仍可在本次页面会话中使用所选外观。
      set(temporaryAppearanceAtom, true);
    }
  },
);

/**
 * 仅在有订阅者时监听媒体查询，重新订阅时补读当前状态。
 * @param query 布局或系统明暗查询条件。
 * @returns 当前是否匹配。
 */
function mediaAtom(query: string) {
  const media = window.matchMedia(query);
  const matchesAtom = atom(media.matches);
  matchesAtom.onMount = (setMatches) => {
    /** 保持窗口或系统变化与当前外观一致。 */
    const sync = () => setMatches(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  };
  return matchesAtom;
}

const mobileAtom = mediaAtom(MOBILE_QUERY);
const systemDarkAtom = mediaAtom("(prefers-color-scheme: dark)");

/** 窄窗口仍接收其他标签页的偏好，恢复桌面布局时直接使用最新选择。 */
const displayPreferenceAtom = atom((get) => {
  const preference = get(appearanceAtom);
  return get(mobileAtom) ? DEFAULT_APPEARANCE : preference;
});

/** 当前布局使用的内置配色基准。 */
export const activePresetAtom = atom((get) => get(displayPreferenceAtom).preset);
/** 保存位置由偏好决定。窗口临时变窄时，仍按原模式判断未提交的草稿是否有效。 */
export const appearanceSchemeAtom = atom((get): Scheme => {
  const { mode } = get(appearanceAtom);
  if (mode !== "system") return mode;
  return get(systemDarkAtom) ? "dark" : "light";
});

/** 当前模式实际使用的自定义配色，没有保存过的模式继续用内置预设。 */
export const activePaletteAtom = atom((get) => {
  const { custom, palettes } = get(displayPreferenceAtom);
  return custom ? palettes?.[get(appearanceSchemeAtom)] : undefined;
});

interface PaletteDraft {
  source: Appearance;
  scheme: Scheme;
  field: keyof Palette;
  initial: Palette;
  colors: Palette;
}

const draftAtom = atom<PaletteDraft | null>(null);

/** 外部偏好或模式变化使旧草稿失效，避免关闭后用过期颜色覆盖另一个页面的选择。 */
export const paletteDraftAtom = atom((get) => {
  const draft = get(draftAtom);
  if (
    !draft ||
    draft.source !== get(appearanceAtom) ||
    draft.scheme !== get(appearanceSchemeAtom)
  ) {
    return null;
  }
  return draft;
});

/** 侧栏只关心面板开关，拖动色盘时无需重绘整棵目录。 */
export const paletteOpenAtom = atom((get) => get(paletteDraftAtom) !== null);

/** 试色始终停留在当前标签页，点击应用才整体写入一次。 */
export const editPaletteAtom = atom(
  null,
  (
    get,
    set,
    action:
      | { type: "open"; initial: Palette }
      | { type: "field"; field: keyof Palette }
      | { type: "preview"; colors: Palette }
      | { type: "apply" | "cancel" },
  ) => {
    if (action.type === "open") {
      set(draftAtom, {
        source: get(appearanceAtom),
        scheme: get(appearanceSchemeAtom),
        field: "page",
        initial: action.initial,
        colors: action.initial,
      });
      return;
    }
    const draft = get(paletteDraftAtom);
    if (action.type === "field") {
      if (draft) set(draftAtom, { ...draft, field: action.field });
      return;
    }
    if (action.type === "preview") {
      if (draft) set(draftAtom, { ...draft, colors: action.colors });
      return;
    }
    if (draft && action.type === "apply") {
      set(appearanceAtom, {
        custom: true,
        palettes: { ...draft.source.palettes, [draft.scheme]: draft.colors },
      });
    }
    set(draftAtom, null);
  },
);

/** 没有调色时保持现有页面原样，打开面板不会改变内置主题。 */
export const displayPaletteAtom = atom((get) => {
  if (get(mobileAtom)) return undefined;
  const draft = get(paletteDraftAtom);
  if (draft) {
    const { colors, initial } = draft;
    if (
      colors.page !== initial.page ||
      colors.sidebar !== initial.sidebar ||
      colors.accent !== initial.accent
    ) {
      return colors;
    }
  }
  return get(activePaletteAtom);
});

/** 用户可在任意模式取深色或浅色背景，卡片和代码高亮应跟随实际阅读亮度。 */
export const darkModeAtom = atom((get) => {
  if (get(mobileAtom)) return false;
  const colors = get(displayPaletteAtom);
  return colors ? prefersLightInk(colors.page) : get(appearanceSchemeAtom) === "dark";
});
