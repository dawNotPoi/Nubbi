import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useIsMobile } from "@/hooks/useIsMobile";
import { ChevronDown, Grid2X2, PanelTop } from "lucide-react";
import type { ReactElement } from "react";
import type { MeetingLayout, MeetingStage } from "../hooks/useMeetingStage";

const LAYOUT_OPTIONS = [
  { value: "grid", label: "宫格视图", icon: Grid2X2 },
  { value: "list", label: "演讲者视图", icon: PanelTop },
] satisfies {
  value: MeetingLayout;
  label: string;
  icon: typeof Grid2X2;
}[];

type LayoutModeSelectProps = {
  stage: MeetingStage;
};

/**
 * 多人会议始终提供视图切换，同时有开关镜头成员时可过滤画面。
 * @param props 当前会话的舞台状态与切换操作。
 * @returns 具有单选视图和独立复选开关的菜单。
 */
export function LayoutModeSelect({ stage }: LayoutModeSelectProps): ReactElement {
  const mobile = useIsMobile();
  const { layout, setLayout, canHideNonVideo, hideNonVideo, setHideNonVideo } = stage;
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
            if (value === "grid" || value === "list") setLayout(value);
          }}
        >
          {LAYOUT_OPTIONS.map(({ value, label, icon: Icon }) => (
            <DropdownMenuRadioItem
              key={value}
              value={value}
              closeOnClick
              className="meeting-room__layout-menu-item"
            >
              <Icon size={14} aria-hidden="true" />
              <span>{label}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem
          className="meeting-room__layout-menu-item"
          checked={hideNonVideo}
          disabled={!canHideNonVideo}
          onCheckedChange={setHideNonVideo}
          closeOnClick={mobile}
        >
          隐藏未开视频成员
        </DropdownMenuCheckboxItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
