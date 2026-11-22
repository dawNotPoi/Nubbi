import { Fragment, type PropsWithChildren, type ReactElement } from "react";
import { NubbiBrand } from "@/components/brand/NubbiBrand";
import { authText } from "../../model/authText";

/**
 * 为单步认证表单提供居中的稳定卡片，空间不足时由页面承载溢出内容。
 * @param props 登录、注册、验证或重置密码等既有认证内容。
 * @returns 桌面分栏、移动端单卡片的认证布局。
 */
export function AuthShell({ children }: PropsWithChildren): ReactElement {
  return (
    <div className="auth-shell relative w-full bg-surface-subtle text-text-primary">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0">
        <img
          alt=""
          className="h-full w-full object-cover object-[38%_center] sm:object-center"
          decoding="async"
          fetchPriority="high"
          height={941}
          loading="eager"
          src="/brand/auth-workspace-hq.webp"
          width={1672}
        />
        <div className="absolute inset-0 bg-canvas/15" />
      </div>

      <div className="auth-shell-layout relative z-10 mx-auto grid w-full max-w-[1480px] grid-cols-1 items-center gap-0 lg:grid-cols-[minmax(0,1fr)_minmax(380px,440px)] lg:gap-12 xl:gap-16">
        <AuthBrandPanel />

        <main className="auth-shell-main flex w-full min-w-0 justify-center lg:justify-end">
          <section className="auth-shell-card w-full max-w-[440px]">
            <div className="auth-shell-content">{children}</div>
          </section>
        </main>
      </div>
    </div>
  );
}

/**
 * 渲染桌面认证页的品牌叙事层；移动端隐藏该层，把单屏空间优先留给认证表单。
 * @returns 与整页工作台背景融合的 Nubbi 品牌内容。
 */
function AuthBrandPanel(): ReactElement {
  return (
    <aside className="auth-brand-panel hidden h-full min-h-0 w-full items-center justify-center lg:flex">
      <div className="auth-brand-story">
        <NubbiBrand
          markClassName="!size-10"
          size="md"
          wordmarkClassName="!text-[20px] !font-semibold !tracking-[0.04em]"
        />

        <div className="mt-8">
          <p className="auth-brand-title whitespace-pre-line">
            {authText.brand.tagline}
          </p>
          <p className="mt-5 text-[15px] leading-7 text-text-muted">
            {authText.brand.description}
          </p>
        </div>

        <p className="mt-7 flex items-center gap-3 text-[12px] tracking-[0.12em] text-text-muted">
          {authText.brand.keywords.map((keyword, index) => (
            <Fragment key={keyword}>
              {index > 0 && <span aria-hidden="true">·</span>}
              <span>{keyword}</span>
            </Fragment>
          ))}
        </p>
      </div>
    </aside>
  );
}
