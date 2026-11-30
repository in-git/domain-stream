import type { ReactNode } from 'react';

interface CategoryBarProps {
  /** 除「全部」之外的分类项 */
  categories: string[];
  /** 当前选中的分类 */
  value: string;
  onChange: (category: string) => void;
  /** 无障碍标签，如「文章分类」 */
  label: string;
  /** 深色叠加场景（视频沉浸流、播放列表） */
  overlay?: boolean;
  /** 是否吸顶在 14（顶栏高度 3.5rem）下方，默认开启 */
  sticky?: boolean;
  /** 仅渲染分类按钮，不带容器底色与吸顶（用于顶栏内嵌） */
  bare?: boolean;
  /** 右侧操作区（排序、视图切换等） */
  actions?: ReactNode;
  className?: string;
}

/**
 * 全站分类条：统一文章 / 图文 / 视频板块的选中态与间距。
 * 亮色场景使用主色高亮，深色叠加场景使用白色高亮。
 */
export function CategoryBar({
  categories,
  value,
  onChange,
  label,
  overlay = false,
  sticky = true,
  bare = false,
  actions,
  className = '',
}: CategoryBarProps) {
  const items = ['全部', ...categories.filter((item) => item !== '全部')];

  const shellClass = bare
    ? ''
    : `${sticky ? 'sticky top-14 z-10' : ''} border-b px-2 backdrop-blur-xl ${
        overlay ? 'border-white/10 bg-black/55' : 'border-app-border bg-app-filter/95'
      }`;

  return (
    <div className={`${shellClass} ${className}`}>
      <div className={`flex items-center gap-2 ${bare ? '' : 'py-2'}`}>
        <div
          role="tablist"
          aria-label={label}
          className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {items.map((item) => {
            const active = value === item;
            return (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChange(item)}
                className={`shrink-0 rounded-app px-2 py-2 text-[12px] font-medium leading-none transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-primary ${
                  active
                    ? overlay
                      ? 'bg-white text-black'
                      : 'bg-app-primary text-app-primary-fg'
                    : overlay
                      ? 'bg-white/10 text-white/70 hover:bg-white/15 hover:text-white'
                      : 'bg-app-surface text-app-muted hover:bg-app-card hover:text-app-text'
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>
        {actions}
      </div>
    </div>
  );
}
