import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useIsMobile } from "@/hooks/useIsMobile";
import { ChevronDown, Grid2X2, PanelRight } from "lucide-react";
import type { ReactElement } from "react";
import type { MeetingLayout } from "../hooks/useMeetingStage";

const LAYOUT_OPTIONS = [
  { value: "grid", label: "宫格布局", icon: Grid2X2 },
  { value: "list", label: "列表布局", icon: PanelRight },
] satisfies {
  value: MeetingLayout;
  label: string;
  icon: typeof Grid2X2;
}[];

type LayoutModeSelectProps = {
  layout: MeetingLayout;
  onChange: (layout: MeetingLayout) => void;
};

/**
 * 切换会中舞台「宫格布局 / 列表布局」的顶栏下拉选择器。
 * @param props 当前生效的布局模式与切换回调。
 * @returns 带当前图标、文案与单选勾选菜单的布局下拉按钮。
 */
export function LayoutModeSelect({ layout, onChange }: LayoutModeSelectProps): ReactElement {
  const mobile = useIsMobile();
  const currentOption =
    LAYOUT_OPTIONS.find((option) => option.value === layout) ?? LAYOUT_OPTIONS[0];
  const CurrentIcon = currentOption.icon;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="xs"
            pressable
            className="meeting-room__layout-trigger"
            aria-label={`画面布局：${currentOption.label}`}
            title={currentOption.label}
          />
        }
      >
        <CurrentIcon size={13.5} aria-hidden="true" />
        <span className="meeting-room__top-label">{currentOption.label}</span>
        <ChevronDown size={13} className="meeting-room__layout-chevron" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={6}
        aria-label="选择画面布局"
        className="meeting-room__layout-menu"
      >
        <DropdownMenuRadioGroup
          value={layout}
          onValueChange={(value) => {
            if (value === "grid" || value === "list") onChange(value);
          }}
        >
          {LAYOUT_OPTIONS.map(({ value, label, icon: Icon }) => (
            <DropdownMenuRadioItem
              key={value}
              value={value}
              closeOnClick={mobile || undefined}
              className="meeting-room__layout-menu-item"
            >
              <Icon size={14} aria-hidden="true" />
              <span>{label}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
