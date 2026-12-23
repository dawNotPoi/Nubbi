import { useAtomValue, useSetAtom, useStore } from "jotai";
import { Check, Moon, RotateCcw, Sun, X } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState, type ReactElement, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "@/components/ui/color-picker";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogPopup,
  DialogPortal,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { normalizeHex, prefersLightInk, type Palette } from "@/lib/appearance/colors";
import {
  editPaletteAtom,
  MODE_LABELS,
  paletteDraftAtom,
  paletteOpenAtom,
  temporaryAppearanceAtom,
} from "@/store/atom/appearance";
import "./style.css";

const COLOR_LABELS = { page: "页面背景", sidebar: "侧栏前景", accent: "强调色" } as const;
const fields = Object.keys(COLOR_LABELS) as Array<keyof Palette>;

/**
 * @param props 当前编辑的区域与明暗模式、已选色和取色回调。
 * @returns 从主题读取的常用色。页面与侧栏同一列为配套色。
 */
function ColorSuggestions({
  field,
  scheme,
  value,
  onSelect,
}: {
  field: keyof Palette;
  scheme: "light" | "dark";
  value: string;
  onSelect: (hex: string) => void;
}): ReactElement {
  const [colors] = useState(() =>
    getComputedStyle(document.documentElement)
      .getPropertyValue("--suggest-" + field + "-" + scheme)
      .trim()
      .split(/\s+/)
      .map(normalizeHex)
      .filter((color) => color !== null),
  );
  return (
    <div className="flex justify-between" role="group" aria-label={COLOR_LABELS[field] + "常用色"}>
      {colors.map((color) => (
        <Button
          key={color}
          variant="ghost"
          size="icon"
          className="nubbi-color-option"
          aria-label={COLOR_LABELS[field] + " " + color}
          title={color}
          aria-pressed={value === color}
          onClick={() => onSelect(color)}
        >
          <span style={{ backgroundColor: color }} data-light-ink={prefersLightInk(color)}>
            {value === color && <Check aria-hidden="true" />}
          </span>
        </Button>
      ))}
    </div>
  );
}

/**
 * @param props 当前取色对象按钮供浮层打开时聚焦。
 * @returns 每次打开都重新建立的取色面板，保留未完成的十六进制输入。
 */
function PaletteControls({
  selectedField,
}: {
  selectedField: RefObject<HTMLButtonElement | null>;
}): ReactElement | null {
  const store = useStore();
  const draft = useAtomValue(paletteDraftAtom);
  const edit = useSetAtom(editPaletteAtom);
  const [input, setInput] = useState<string | null>(null);
  const hexInput = useRef<HTMLInputElement>(null);
  const errorId = useId();
  if (!draft) return null;

  const { colors, initial, scheme, field } = draft;
  const ModeIcon = scheme === "dark" ? Moon : Sun;
  const value = colors[field];
  const invalid = input !== null && normalizeHex(input) === null;
  const changed = fields.some((key) => colors[key] !== initial[key]);

  /**
   * @param color 合法颜色才进入全页预览，未完成的文本继续保留在输入框中。
   */
  const preview = (color: string): void => {
    if (color === value) return;
    edit({ type: "preview", colors: { ...colors, [field]: color } });
  };

  /**
   * @param color 色盘、常用色或单项还原给出的完整结果。
   */
  const pick = (color: string): void => {
    setInput(null);
    preview(color);
  };

  /**
   * @returns 应用只提交有效草稿，受限环境提示实际保留范围。
   */
  const apply = (): void => {
    if (invalid || !changed) return;
    edit({ type: "apply" });
    if (store.get(temporaryAppearanceAtom)) toast.info("浏览器无法保存设置，配色仅在本页生效。");
  };

  return (
    <>
      <div className="flex items-center gap-3 px-4 pb-3 pt-3">
        <DialogTitle className="text-base font-semibold">自定义配色</DialogTitle>
        <span className="inline-flex items-center gap-1 text-xs text-text-muted">
          <ModeIcon className="size-3.5" aria-hidden="true" />
          {MODE_LABELS[scheme]}方案
        </span>
        <DialogClose
          render={
            <Button className="ml-auto" size="icon" variant="ghost" aria-label="关闭配色面板" />
          }
        >
          <X aria-hidden="true" />
        </DialogClose>
      </div>
      <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-4">
        <div role="group" aria-label="取色对象" className="grid grid-cols-3 gap-2 py-1">
          {fields.map((key) => (
            <Button
              key={key}
              ref={key === field ? selectedField : undefined}
              variant="ghost"
              className="nubbi-palette-field"
              aria-pressed={field === key}
              onClick={() => {
                edit({ type: "field", field: key });
                setInput(null);
              }}
            >
              <span
                style={{ backgroundColor: colors[key] }}
                data-light-ink={prefersLightInk(colors[key])}
              >
                {field === key && <Check aria-hidden="true" />}
              </span>
              {COLOR_LABELS[key]}
            </Button>
          ))}
        </div>
        <div className="mt-4">
          <ColorPicker
            key={field}
            label={COLOR_LABELS[field]}
            value={value}
            referenceColor={colors.accent}
            onChange={pick}
          />
        </div>
        <div className="mt-2">
          <ColorSuggestions
            key={field}
            field={field}
            scheme={scheme}
            value={value}
            onSelect={pick}
          />
        </div>
        <div className="mt-3 flex items-center gap-2">
          <label className="flex items-center gap-2 text-xs font-medium text-text-muted">
            HEX
            <Input
              ref={hexInput}
              className="w-28 font-mono text-sm uppercase"
              aria-label={COLOR_LABELS[field] + " HEX"}
              aria-invalid={invalid}
              aria-describedby={invalid ? errorId : undefined}
              autoComplete="off"
              spellCheck={false}
              value={input ?? value}
              onFocus={(event) => event.currentTarget.select()}
              onChange={(event) => {
                const text = event.currentTarget.value;
                setInput(text);
                const color = normalizeHex(text);
                if (color) preview(color);
              }}
              onBlur={() => {
                if (!invalid) setInput(null);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.nativeEvent.isComposing && !invalid)
                  setInput(null);
              }}
            />
          </label>
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto text-xs"
            disabled={!invalid && value === initial[field]}
            onClick={() => {
              pick(initial[field]);
              hexInput.current?.focus();
            }}
          >
            <RotateCcw aria-hidden="true" />
            还原此项
          </Button>
        </div>
      </div>
      <div className="flex items-center gap-2 border-t border-border-row px-4 py-3">
        <DialogDescription className="mr-auto text-xs text-text-muted" role="status">
          {invalid ? (
            <span className="text-destructive-foreground" id={errorId}>
              请输入 3 或 6 位 HEX 色值
            </span>
          ) : (
            "文字和图标自动适配"
          )}
        </DialogDescription>
        <DialogClose render={<Button variant="outline" />}>取消</DialogClose>
        <Button variant="primary" disabled={invalid || !changed} onClick={apply}>
          应用
        </Button>
      </div>
    </>
  );
}

/**
 * 透明遮罩保持页面原色，同时隔离页面上的其他操作。编辑器独立于会自动关闭的菜单。
 * @param props 结束试色后回到原来的账户入口。
 * @returns 使用共享对话框管理焦点、外部点击和退出的桌面取色器。
 */
export default function AppearanceEditor({
  returnFocus,
}: {
  returnFocus: RefObject<HTMLButtonElement | null>;
}): ReactElement {
  const open = useAtomValue(paletteOpenAtom);
  const edit = useSetAtom(editPaletteAtom);
  const selectedField = useRef<HTMLButtonElement>(null);

  // 仅清理已结束或失效的草稿。窄屏会卸载侧栏，不能在卸载时丢弃有效的取色结果。
  useLayoutEffect(() => {
    if (!open) edit({ type: "cancel" });
  }, [open, edit]);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) edit({ type: "cancel" });
      }}
    >
      <DialogPortal>
        <DialogPopup
          className="nubbi-palette-editor fixed bottom-4 right-4 z-[var(--z-popover)] flex max-h-[calc(100dvh-32px)] w-[336px] flex-col overflow-hidden rounded-panel border border-border-default bg-surface text-text-primary shadow-soft outline-none"
          initialFocus={selectedField}
          finalFocus={returnFocus}
          onClick={(event) => event.stopPropagation()}
        >
          {open && <PaletteControls selectedField={selectedField} />}
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  );
}
