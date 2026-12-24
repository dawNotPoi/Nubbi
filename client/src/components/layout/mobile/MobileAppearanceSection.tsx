import { SheetRow } from "@/components/ui/sheet";
import {
  appearanceAtom,
  appearanceSchemeAtom,
  MODE_LABELS,
  PRESET_LABELS,
  temporaryAppearanceAtom,
  type AppearanceMode,
  type AppearancePreset,
} from "@/store/atom/appearance";
import { useAtom, useAtomValue } from "jotai";
import { Check, ChevronRight, Monitor, Moon, Sun } from "lucide-react";
import { useId, useState, type ReactElement } from "react";
import MobileIconSlot from "./MobileIconSlot";

const MODE_ICONS = { light: Sun, dark: Moon, system: Monitor };
const MODES = Object.keys(MODE_LABELS) as AppearanceMode[];
const PRESETS = Object.keys(PRESET_LABELS) as AppearancePreset[];

/**
 * 折叠状态随抽屉内容卸载而重置，外观偏好由两端共享。仅改选时写入，避免停用桌面自定义配色。
 * @returns 可连续比较明暗和内置预设的手机外观区。
 */
export default function MobileAppearanceSection(): ReactElement {
  const [{ mode, preset }, setAppearance] = useAtom(appearanceAtom);
  const scheme = useAtomValue(appearanceSchemeAtom);
  const temporary = useAtomValue(temporaryAppearanceAtom);
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const ModeIcon = MODE_ICONS[mode];

  return (
    <div>
      <SheetRow
        aria-controls={id}
        aria-expanded={expanded}
        className="group [&>svg]:size-4 [&>svg]:text-text-placeholder"
        onClick={() => setExpanded((value) => !value)}
      >
        <MobileIconSlot>
          <ModeIcon />
        </MobileIconSlot>
        <span className="shrink-0">外观</span>
        <span className="min-w-0 flex-1 truncate text-right text-[12.5px] text-text-subtle">
          {PRESET_LABELS[preset]} · {MODE_LABELS[mode]}
        </span>
        <ChevronRight
          aria-hidden="true"
          className="group-aria-expanded:rotate-90 motion-safe:transition-transform"
        />
      </SheetRow>
      <div id={id} hidden={!expanded} className="space-y-2 px-2.5 pb-3">
        {mode === "system" && (
          <p className="text-right text-xs text-text-muted">当前为{MODE_LABELS[scheme]}</p>
        )}
        <div
          role="radiogroup"
          aria-label="显示模式"
          className="grid grid-cols-3 rounded-control bg-bg-panel p-0.5"
        >
          {MODES.map((value) => {
            const Icon = MODE_ICONS[value];
            return (
              <label key={value} className="relative min-w-0 cursor-pointer">
                <input
                  type="radio"
                  className="peer sr-only"
                  name={`${id}-mode`}
                  value={value}
                  checked={mode === value}
                  onChange={() => setAppearance({ mode: value })}
                />
                <span className="flex min-h-11 items-center justify-center gap-1 rounded-compact text-[13px] whitespace-nowrap text-text-muted peer-checked:bg-surface peer-checked:font-medium peer-checked:text-text-primary peer-checked:shadow-[var(--shadow-xs)] peer-focus-visible:ring-2 peer-focus-visible:ring-focus-ring">
                  <Icon aria-hidden="true" className="size-4 shrink-0" />
                  {MODE_LABELS[value]}
                </span>
              </label>
            );
          })}
        </div>
        <div role="radiogroup" aria-label="主题配色" className="grid grid-cols-3 gap-1.5">
          {PRESETS.map((value) => (
            <label key={value} className="relative min-w-0 cursor-pointer">
              <input
                type="radio"
                className="peer sr-only"
                name={`${id}-preset`}
                value={value}
                checked={preset === value}
                onChange={() => setAppearance({ preset: value })}
              />
              <span className="flex min-h-11 flex-col items-center gap-1 rounded-control border border-border-row py-1.5 text-xs text-text-muted peer-checked:border-focus-border peer-checked:font-medium peer-checked:text-text-primary peer-focus-visible:ring-2 peer-focus-visible:ring-focus-ring">
                <span
                  aria-hidden="true"
                  className="nubbi-appearance-sample"
                  data-preset={value}
                  data-scheme={scheme}
                />
                <span className="relative">
                  {preset === value && (
                    <Check aria-hidden="true" className="absolute top-0.5 right-full mr-1 size-3 text-brand" />
                  )}
                  {PRESET_LABELS[value]}
                </span>
              </span>
            </label>
          ))}
        </div>
        {temporary && (
          <p role="status" className="px-1.5 text-xs text-text-muted">
            浏览器无法保存设置，仅在本页生效。
          </p>
        )}
      </div>
    </div>
  );
}
