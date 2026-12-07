import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { createWhiteboardStore, setFontFamilyStack, WhiteboardEditor } from "@haklex/rich-ext-whiteboard/editor";
import fonts from "./hand-font.cjs";

const scene = JSON.parse(document.getElementById("scene").textContent);
const handPicker = document.getElementById("chinese-hand");
await Promise.all(fonts.faces.map(([family]) => document.fonts.load(`24px "${family}"`)));
const store = createWhiteboardStore({ elements: scene.elements, files: scene.files || {} });
const view = document.getElementById("view");
const preview = document.getElementById("preview");
view.hidden = false;
const root = createRoot(view);
/** 切换字体时复用同一画布状态，缩放、选择和未保存文字得以保留。 */
function renderHand() {
  const handFont = fonts.resolveHand(handPicker.value).stack;
  setFontFamilyStack(5, handFont);
  root.render(createElement(WhiteboardEditor, { store, theme: "light", handFontOverride: handFont }));
}
handPicker.addEventListener("change", renderHand);
renderHand();
preview.hidden = true;
document.getElementById("edit").hidden = true;
const save = document.getElementById("save");
save.hidden = false;
save.onclick = () => {
  const { elements, files } = store.getState();
  const appState = { ...scene.appState, nubbiChineseHand: handPicker.value };
  const result = JSON.stringify({ ...scene, appState, elements, files }, null, 2);
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([result], { type: "application/json" }));
  link.download = document.documentElement.dataset.filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
