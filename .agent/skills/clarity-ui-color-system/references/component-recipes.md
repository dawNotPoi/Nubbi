# 核心组件纯色彩状态配方 (Pure Color State Recipes)

> 以下配方仅定义背景色、前景色（文字与 `currentColor` 图标）、边框色与聚焦光环；组件尺寸、圆角与字体排版由宿主项目自行决定。

## 1. 空间基座：白画布 + 低对比灰侧边栏

```css
.surface-canvas {
  background-color: var(--bg-canvas); /* #FFFFFF */
  color: var(--fg-primary);           /* #18191B */
}

.surface-sidebar {
  background-color: var(--bg-sidebar);            /* #F9F9FA */
  border-right: 1px solid var(--border-hairline); /* #EFEFF1 */
}
```

## 2. 多背景自适应图标按钮 (Hover / Focus / Click 叠层差分)

```css
.icon-btn {
  background-color: transparent;
  color: var(--fg-secondary);
}

.icon-btn:hover {
  background-color: var(--stack-selected);
  color: var(--fg-primary);
}

.icon-btn:focus-visible {
  outline: none;
  background-color: var(--stack-focus);
  color: var(--fg-primary);
  box-shadow: var(--ring-accent);
}

.icon-btn:active {
  scale: 0.96; /* 不切换更深背景色，用微缩动效反馈点击 */
}

.icon-btn:disabled {
  background-color: transparent;
  color: var(--fg-disabled);
}
```

## 3. 侧边栏导航项（长驻选中态 = 内嵌灰槽色 `#ECEEF2`，与轻悬浮和瞬间点击态清晰分层）

```css
.nav-item {
  background-color: transparent;
  color: var(--fg-secondary);
}

.nav-item:hover {
  background-color: var(--stack-hover);
  color: var(--fg-primary);
}

.nav-item:active {
  scale: 0.99; /* 保持当前底色不闪暗，采用轻缩动效反馈 */
}

.nav-item[aria-current="page"],
.nav-item.is-selected {
  background-color: var(--bg-selected);
  color: var(--fg-primary);
}

.nav-item.is-selected:hover {
  background-color: var(--clarity-gray-4);
}

.nav-item.is-selected .nested-icon-btn {
  color: var(--fg-tertiary);
}
.nav-item.is-selected .nested-icon-btn:hover {
  background-color: var(--clarity-gray-5);
  color: var(--fg-primary);
}
.nav-item.is-selected .nested-icon-btn:active {
  scale: 0.96;
}
```

## 4. 重要主按钮（高饱和强调蓝）与次级线框按钮

```css
.btn-primary {
  background-color: var(--accent-bg);
  color: var(--fg-on-accent);
}
.btn-primary:hover { background-color: var(--accent-bg-hover); }
.btn-primary:focus-visible { outline: none; box-shadow: var(--ring-accent); }
.btn-primary:active { scale: 0.98; }

.btn-secondary {
  background-color: var(--bg-canvas);
  color: var(--fg-primary);
  border: 1px solid var(--border-default);
}
.btn-secondary:hover {
  background-color: var(--clarity-gray-2);
  border-color: var(--border-strong);
}
.btn-secondary:active {
  scale: 0.98;
}
```

## 5. 内嵌灰槽分段控制器（与侧边栏选中态共享 `#ECEEF2`）

```css
.segmented-track {
  background-color: var(--bg-subtle);
}

.segmented-item {
  background-color: transparent;
  color: var(--fg-secondary);
}

.segmented-item:hover {
  background-color: var(--clarity-gray-4);
  color: var(--fg-primary);
}

.segmented-item.is-selected {
  background-color: var(--bg-elevated);
  color: var(--fg-primary);
  box-shadow: var(--shadow-xs);
}
```
