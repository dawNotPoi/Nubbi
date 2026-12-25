import CreateMeetingModal from "@/components/meeting/CreateMeetingModal";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useState, type ReactElement } from "react";
import DesktopHome from "./components/DesktopHome";
import MobileHome from "./components/MobileHome";
import { useHomeController } from "./hooks/useHomeController";
import "./style.css";

/**
 * 页面在断点与数据阶段切换时保留同一个会议表单、文件输入框和查询控制器。
 * @returns 当前布局的首页及跨布局常驻入口。
 */
export default function HomePage(): ReactElement {
  useDocumentTitle("首页");
  const mobile = useIsMobile();
  const [meetingOpen, setMeetingOpen] = useState(false);
  const home = useHomeController(mobile, () => setMeetingOpen(true));
  const { inputRef, handleInputChange } = home.upload;
  const HomeContent = mobile ? MobileHome : DesktopHome;
  return (
    <>
      <HomeContent home={home} />
      <CreateMeetingModal open={meetingOpen} onClose={() => setMeetingOpen(false)} />
      <input
        ref={inputRef}
        type="file"
        multiple
        hidden
        aria-label="选择上传文件"
        onChange={handleInputChange}
      />
    </>
  );
}
