import { useId, useState, type KeyboardEvent, type PointerEvent, type ReactElement } from "react";
import { toHex, toRgb } from "@/lib/appearance/colors";
import "./color-picker.css";

interface Hsv {
  hue: number;
  saturation: number;
  brightness: number;
}

/**
 * @param hex 已校验的六位十六进制颜色。
 * @param fallbackHue 灰阶没有色相，保留上次选择以便用户继续加深颜色。
 * @returns 色相、饱和度和明度，后两项范围为 0 至 1。
 */
function fromHex(hex: string, fallbackHue: number): Hsv {
  const [r, g, b] = toRgb(hex);
  const max = Math.max(r, g, b);
  const delta = max - Math.min(r, g, b);
  let hue = fallbackHue;
  if (delta) {
    const sector =
      max === r ? (g - b) / delta : max === g ? 2 + (b - r) / delta : 4 + (r - g) / delta;
    hue = (sector * 60 + 360) % 360;
  }
  return { hue, saturation: max ? delta / max : 0, brightness: max / 255 };
}

/**
 * @param hsv 当前取色点。
 * @returns 与色盘相同的 sRGB 颜色。
 */
function fromHsv({ hue, saturation, brightness }: Hsv): string {
  /**
   * @param offset 三原色在色相环上的偏移。
   * @returns 对应通道的强度。
   */
  const channel = (offset: number): number => {
    const k = (offset + hue / 60) % 6;
    return brightness * (1 - saturation * Math.max(0, Math.min(k, 4 - k, 1))) * 255;
  };
  return toHex([channel(5), channel(3), channel(1)]);
}

/**
 * @param value 比例值。
 * @returns 拖出色盘时仍落在最近的边缘。
 */
function clamp(value: number): number {
  return Math.max(0, Math.min(value, 1));
}

interface ColorPickerProps {
  value: string;
  label: string;
  referenceColor: string;
  onChange: (value: string) => void;
}

/**
 * 用同一组坐标支持指针、触摸和键盘；无彩色与纯黑仍能记住色相和拖动位置。
 * @param props 规范色值、取色对象名称、灰阶起始色相的参考色与即时预览回调。
 * @returns 饱和度与明度平面、色相滑轨。
 */
export function ColorPicker({
  value,
  label,
  referenceColor,
  onChange,
}: ColorPickerProps): ReactElement {
  const helpId = useId();
  const [point, setPoint] = useState(() => fromHex(value, fromHex(referenceColor, 0).hue));
  const current = fromHsv(point) === value ? point : fromHex(value, point.hue);
  const { hue, saturation, brightness } = current;

  /**
   * @param patch 只更新被用户操作的色彩维度，保留其他维度的精度。
   */
  const update = (patch: Partial<Hsv>): void => {
    const next = { ...current, ...patch };
    setPoint(next);
    onChange(fromHsv(next));
  };

  /**
   * @param event 捕获后的指针位置按色盘当前尺寸归一化。
   */
  const pick = (event: PointerEvent<HTMLDivElement>): void => {
    const rect = event.currentTarget.getBoundingClientRect();
    update({
      saturation: clamp((event.clientX - rect.left) / rect.width),
      brightness: clamp(1 - (event.clientY - rect.top) / rect.height),
    });
  };

  /**
   * @param event 任一坐标获得焦点时都可以用上下左右移动取色点。
   */
  const move = (event: KeyboardEvent<HTMLDivElement>): void => {
    const step = event.shiftKey ? 0.1 : 0.01;
    switch (event.key) {
      case "ArrowLeft":
        update({ saturation: clamp(saturation - step) });
        break;
      case "ArrowRight":
        update({ saturation: clamp(saturation + step) });
        break;
      case "ArrowDown":
        update({ brightness: clamp(brightness - step) });
        break;
      case "ArrowUp":
        update({ brightness: clamp(brightness + step) });
        break;
      default:
        return;
    }
    event.preventDefault();
  };

  return (
    <div className="nubbi-color-picker" role="group" aria-label={label + "取色盘"}>
      <span className="sr-only" id={helpId}>
        左右调整饱和度，上下调整明度，按住 Shift 加快调整。
      </span>
      <div
        className="nubbi-color-plane"
        style={{ backgroundColor: fromHsv({ hue, saturation: 1, brightness: 1 }) }}
        onPointerDown={(event) => {
          if (event.button !== 0 || !event.isPrimary) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          pick(event);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) pick(event);
        }}
        onKeyDown={move}
      >
        <input
          type="range"
          className="sr-only"
          aria-label={label + "饱和度"}
          aria-describedby={helpId}
          value={Math.round(saturation * 100)}
          onChange={(event) => update({ saturation: event.currentTarget.valueAsNumber / 100 })}
        />
        <input
          type="range"
          className="sr-only"
          aria-label={label + "明度"}
          aria-orientation="vertical"
          aria-describedby={helpId}
          value={Math.round(brightness * 100)}
          onChange={(event) => update({ brightness: event.currentTarget.valueAsNumber / 100 })}
        />
        <span
          className="nubbi-color-cursor"
          style={{
            left: saturation * 100 + "%",
            top: (1 - brightness) * 100 + "%",
            backgroundColor: value,
          }}
          aria-hidden="true"
        />
      </div>
      <input
        type="range"
        aria-label={label + "色相"}
        className="nubbi-color-hue"
        max={360}
        value={Math.round(hue)}
        aria-valuetext={Math.round(hue) + " 度"}
        onChange={(event) => update({ hue: event.currentTarget.valueAsNumber })}
      />
    </div>
  );
}
