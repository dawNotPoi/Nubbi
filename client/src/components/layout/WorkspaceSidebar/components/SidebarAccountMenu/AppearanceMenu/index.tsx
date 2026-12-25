import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { Monitor, Moon, Palette, RotateCcw, SlidersHorizontal, Sun } from "lucide-react";
import type { CSSProperties, ReactElement } from "react";
import {
  normalizeHex,
  prefersLightInk,
  type Palette as ThemeColors,
} from "@/lib/appearance/colors";
import { toast } from "@/components/ui/toast";
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import {
  activePaletteAtom,
  appearanceAtom,
  appearanceSchemeAtom,
  editPaletteAtom,
  DEFAULT_APPEARANCE,
  MODE_LABELS,
  PRESET_LABELS,
  temporaryAppearanceAtom,
  type AppearanceMode,
  type AppearancePreset,
} from "@/store/atom/appearance";
import "./style.css";

const modeIcons = { light: Sun, dark: Moon, system: Monitor };
const modes = Object.keys(MODE_LABELS) as AppearanceMode[];
const presets = Object.keys(PRESET_LABELS) as AppearancePreset[];

/**
 * @returns 直接从当前内置主题取色，避免在菜单里重复维护预设色值。
 */
function currentPalette(): ThemeColors | null {
  const style = getComputedStyle(document.documentElement);
  const page = normalizeHex(style.getPropertyValue("--canvas"));
  const sidebar = normalizeHex(style.getPropertyValue("--sidebar"));
  const accent = normalizeHex(style.getPropertyValue("--primary"));
  return page && sidebar && accent ? { page, sidebar, accent } : null;
}

/**
 * @returns 账户菜单中的外观选项，保持菜单展开供用户在当前页面连续试色。
 */
export default function AppearanceMenu(): ReactElement {
  const [{ mode, preset, palettes }, setAppearance] = useAtom(appearanceAtom);
  const temporary = useAtomValue(temporaryAppearanceAtom);
  const scheme = useAtomValue(appearanceSchemeAtom);
  const active = useAtomValue(activePaletteAtom);
  const edit = useSetAtom(editPaletteAtom);
  const saved = palettes?.[scheme];
  const isDefault =
    !active && mode === DEFAULT_APPEARANCE.mode && preset === DEFAULT_APPEARANCE.preset;

  /** 始终从当前外观开始；已经保存的配色可在上方直接选回。 */
  const customize = (): void => {
    const initial = active ?? currentPalette();
    if (initial) edit({ type: "open", initial });
    else toast.error("未能读取当前配色，请刷新后重试。");
  };

  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        <Palette aria-hidden="true" />
        <span>外观</span>
        <span className="min-w-0 flex-1 truncate text-right text-xs text-text-muted">
          {active ? "自定义" : PRESET_LABELS[preset]} · {MODE_LABELS[mode]}
        </span>
      </DropdownMenuSubTrigger>
      <DropdownMenuContent
        aria-label="外观"
        align="end"
        side="right"
        sideOffset={6}
        className="nubbi-sidebar-menu nubbi-appearance-menu w-56"
      >
        <div className="flex justify-between px-2 pb-1 pt-2 text-xs font-medium text-text-muted">
          显示模式
          {mode === "system" && <span className="font-normal">当前为{MODE_LABELS[scheme]}</span>}
        </div>
        <DropdownMenuRadioGroup
          aria-label="显示模式"
          value={mode}
          onValueChange={(value: AppearanceMode) => setAppearance({ mode: value })}
        >
          {modes.map((value) => {
            const Icon = modeIcons[value];
            return (
              <DropdownMenuRadioItem key={value} value={value} closeOnClick={false}>
                <Icon aria-hidden="true" />
                {MODE_LABELS[value]}
              </DropdownMenuRadioItem>
            );
          })}
        </DropdownMenuRadioGroup>
        <div className="mt-1 border-t border-border-row px-2 pb-1 pt-2 text-xs font-medium text-text-muted">
          主题配色
        </div>
        <DropdownMenuRadioGroup
          aria-label="主题配色"
          value={active ? "custom" : preset}
          onValueChange={(value: AppearancePreset | "custom") =>
            setAppearance(value === "custom" ? { custom: true } : { preset: value })
          }
        >
          {presets.map((value) => (
            <DropdownMenuRadioItem key={value} value={value} closeOnClick={false}>
              <span
                aria-hidden="true"
                className="nubbi-appearance-sample"
                data-preset={value}
                data-scheme={scheme}
              />
              {PRESET_LABELS[value]}
              {value === DEFAULT_APPEARANCE.preset && (
                <span className="text-xs text-text-muted">默认</span>
              )}
            </DropdownMenuRadioItem>
          ))}
          {saved && (
            <DropdownMenuRadioItem value="custom" closeOnClick={false}>
              <span
                className="nubbi-appearance-sample"
                aria-hidden="true"
                data-scheme={prefersLightInk(saved.page) ? "dark" : "light"}
                style={
                  {
                    "--sidebar": saved.sidebar,
                    "--canvas": saved.page,
                    "--primary": saved.accent,
                    "--button-solid-bg": saved.accent,
                  } as CSSProperties
                }
              />
              自定义
            </DropdownMenuRadioItem>
          )}
        </DropdownMenuRadioGroup>
        <DropdownMenuItem aria-haspopup="dialog" onClick={customize}>
          <SlidersHorizontal aria-hidden="true" />
          {active ? "调整自定义配色" : "自定义配色"}
        </DropdownMenuItem>
        <div className="my-1 border-t border-border-row" aria-hidden="true" />
        <DropdownMenuItem
          disabled={isDefault}
          closeOnClick={false}
          onClick={() => setAppearance(DEFAULT_APPEARANCE)}
        >
          <RotateCcw aria-hidden="true" />
          恢复默认
        </DropdownMenuItem>
        {temporary && (
          <p className="px-2 py-1 text-xs text-text-muted" role="status">
            浏览器无法保存设置，仅在本页生效。
          </p>
        )}
      </DropdownMenuContent>
    </DropdownMenuSub>
  );
}
