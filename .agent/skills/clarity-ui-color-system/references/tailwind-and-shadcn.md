# Tailwind CSS (v3 / v4) & shadcn/ui 集成指南

> 仅映射色彩、边框、聚焦环与叠层阴影变量，不覆盖项目原有的 `fontFamily`、`fontSize` 或 `fontWeight` 配置。

## 1. Tailwind CSS v4 (`@theme` 配置)

```css
@import "tailwindcss";
@import "./tokens.css";

@theme inline {
  --color-canvas: var(--bg-canvas);
  --color-sidebar: var(--bg-sidebar);
  --color-subtle: var(--bg-subtle);
  --color-selected: var(--bg-selected);
  --color-elevated: var(--bg-elevated);

  --color-fg-primary: var(--fg-primary);
  --color-fg-secondary: var(--fg-secondary);
  --color-fg-tertiary: var(--fg-tertiary);
  --color-fg-disabled: var(--fg-disabled);

  --color-border-hairline: var(--border-hairline);
  --color-border-default: var(--border-default);
  --color-border-strong: var(--border-strong);

  --color-stack-hover: var(--stack-hover);
  --color-stack-selected: var(--stack-selected);
  --color-stack-focus: var(--stack-focus);
  --color-stack-active: var(--stack-active);
  --color-stack-nested: var(--stack-nested);

  --color-accent: var(--accent-bg);
  --color-accent-hover: var(--accent-bg-hover);
  --color-accent-active: var(--accent-bg-active);
  --color-accent-surface: var(--accent-surface);
}
```

---

## 2. Tailwind CSS v3 (`tailwind.config.ts`)

```ts
import type { Config } from 'tailwindcss';

export default {
  content: ['./src/**/*.{ts,tsx,vue,html}'],
  theme: {
    extend: {
      colors: {
        canvas: '#FFFFFF',
        sidebar: '#F9F9FA',
        subtle: '#ECEEF2',
        selected: '#ECEEF2',
        fg: {
          primary: '#18191B',
          secondary: '#575B63',
          tertiary: '#8A8F99',
          disabled: '#B8BCC4',
        },
        line: {
          hairline: '#EFEFF1',
          DEFAULT: '#E4E6EA',
          strong: '#CFD3DC',
        },
        stack: {
          hover: 'rgba(18, 22, 33, 0.028)',
          selected: 'rgba(18, 22, 33, 0.048)',
          focus: 'rgba(18, 22, 33, 0.068)',
          active: 'rgba(18, 22, 33, 0.095)',
          nested: 'rgba(18, 22, 33, 0.135)',
        },
        brand: {
          50: '#EFF6FF',
          100: '#DBEAFE',
          200: '#BFDBFE',
          500: '#3B82F6',
          600: '#1570EF',
          700: '#0E5FD8',
          800: '#0A4EB8',
        },
      },
    },
  },
} satisfies Config;
```

---

## 3. shadcn/ui 变量无损桥接 (`globals.css`)

```css
:root {
  --background: #FFFFFF;
  --foreground: #18191B;

  --card: #FFFFFF;
  --card-foreground: #18191B;

  --popover: #FFFFFF;
  --popover-foreground: #18191B;

  --primary: #1570EF;
  --primary-foreground: #FFFFFF;

  --secondary: #ECEEF2;
  --secondary-foreground: #18191B;

  --muted: #ECEEF2;
  --muted-foreground: #575B63;

  --accent: rgba(18, 22, 33, 0.028);
  --accent-foreground: #18191B;

  --destructive: #E5484D;
  --destructive-foreground: #FFFFFF;

  --border: #E4E6EA;
  --input: #E4E6EA;
  --ring: #1570EF;

  --sidebar: #F9F9FA;
  --sidebar-foreground: #575B63;
  --sidebar-primary: #1570EF;
  --sidebar-primary-foreground: #FFFFFF;
  --sidebar-accent: #ECEEF2;
  --sidebar-accent-foreground: #18191B;
  --sidebar-border: #EFEFF1;
  --sidebar-ring: #1570EF;
}
```
