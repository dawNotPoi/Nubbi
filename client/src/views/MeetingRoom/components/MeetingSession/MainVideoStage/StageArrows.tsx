import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactElement } from "react";

type StageArrowsProps = {
  onPrevious?: () => void;
  onNext?: () => void;
};

/**
 * 在多页宫格两端提供翻页操作，到达首页或末页后保留按钮位置并禁用对应方向。
 * @param props 当前可用的翻页回调。
 * @returns 两侧可键盘操作的磨砂翻页箭头。
 */
export function StageArrows({ onPrevious, onNext }: StageArrowsProps): ReactElement {
  return (
    <>
      <Button
        variant="ghost"
        size={null}
        pressable
        className="meeting-room__stage-action meeting-room__stage-arrow"
        data-direction="previous"
        aria-label="上一页"
        title="上一页"
        disabled={!onPrevious}
        onClick={onPrevious}
      >
        <ChevronLeft aria-hidden="true" size={20} />
      </Button>
      <Button
        variant="ghost"
        size={null}
        pressable
        className="meeting-room__stage-action meeting-room__stage-arrow"
        data-direction="next"
        aria-label="下一页"
        title="下一页"
        disabled={!onNext}
        onClick={onNext}
      >
        <ChevronRight aria-hidden="true" size={20} />
      </Button>
    </>
  );
}
