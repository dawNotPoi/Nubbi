import { onBeforeUnmount, onMounted, type Ref } from "vue";

/**
 * 使用固定配置离屏绘制，最终 SVG 只作为图片资源，避免把图表内容挂进页面 DOM。
 * @param source 代码围栏中的图表源码。
 * @param id 本文中唯一的绘图编号。
 * @returns 可直接挂载的静态图像。
 */
async function draw(source: string, id: number): Promise<HTMLImageElement> {
  if (/%%\s*\{|^\s*---\s*$/m.test(source)) throw new Error("不接受图表中的配置");
  const { default: mermaid } = await import("mermaid");
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: "strict",
    suppressErrorRendering: true,
    layout: "dagre",
    theme: "neutral",
    fontFamily: getComputedStyle(document.body).fontFamily,
    htmlLabels: false,
    flowchart: { htmlLabels: false, useMaxWidth: false },
  });
  const measure = document.createElement("div");
  measure.style.cssText = "visibility:hidden;position:fixed;inset:0;pointer-events:none;";
  document.body.append(measure);
  try {
    const { svg } = await mermaid.render(`diagram-${id}`, source, measure);
    const image = new Image();
    image.alt = "Mermaid 示意图";
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    await image.decode();
    return image;
  } finally {
    measure.remove();
  }
}

/**
 * 只在图表可见后替换源码，保留随时切回和复制原文的入口。
 * @param block 服务端输出的 Mermaid 代码块。
 * @param id 唯一绘图编号。
 * @returns 无返回值，解析或加载失败时沿用服务端内容。
 */
async function renderDiagram(block: Element, id: number): Promise<void> {
  const canvas = block.querySelector<HTMLElement>("[data-diagram]");
  const source = block.querySelector("pre");
  const copy = block.querySelector("[data-copy]");
  if (!block.isConnected || !canvas || !source || !copy) return;
  try {
    const image = await draw(source.textContent ?? "", id);
    if (!block.isConnected) return;
    // 窄屏略微缩放即可容纳的小图优先完整显示，大图保持字号并局部横向滚动。
    image.style.setProperty("--diagram-min-width", `${Math.round(image.naturalWidth * 0.82)}px`);
    canvas.tabIndex = 0;
    canvas.append(image);
    source.hidden = true;
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.textContent = "看源码";
    toggle.addEventListener("click", () => {
      canvas.hidden = !canvas.hidden;
      source.hidden = !canvas.hidden;
      toggle.textContent = canvas.hidden ? "看图表" : "看源码";
    });
    copy.before(toggle);
  } catch {
    // 不展示底层异常，源码与复制功能即使离线也能使用。
    canvas.textContent = "图表暂时无法显示，已保留源码。";
  }
}

/**
 * 只在读者靠近图表时加载绘图库，串行绘制以免全局配置相互覆盖。
 * @param body 当前文章的 Markdown 区域。
 * @returns 无返回值。
 */
export function useDiagrams(body: Readonly<Ref<HTMLElement | null>>): void {
  let observer: IntersectionObserver | undefined;
  onMounted(() => {
    const blocks = body.value?.querySelectorAll("[data-mermaid]");
    if (!blocks?.length || !("IntersectionObserver" in window)) return;
    let queue = Promise.resolve();
    let nextId = 0;
    observer = new IntersectionObserver((entries, current) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        current.unobserve(entry.target);
        queue = queue.then(() => renderDiagram(entry.target, ++nextId));
      }
    }, { rootMargin: "280px" });
    blocks.forEach(block => observer?.observe(block));
  });
  onBeforeUnmount(() => observer?.disconnect());
}
