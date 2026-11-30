import {
  FileText,
  Images,
  LayoutGrid,
  Layers,
  MessageCircle,
  Settings,
  UserRound,
  Video,
  type LucideIcon,
} from 'lucide-react';
import icpIcon from '../../assets/icp-icon.svg';
import policeIcon from '../../assets/police-icon.svg';
import { publicFileUrl, useSystemInfo } from '../../lib/systemInfo';
import { findModuleKeyBySection, navIconUrl, parseNav, sectionKeyOf } from './navConfig';

interface LeftSidebarProps {
  activeSection: string;
  onSelectSection: (section: string, force?: boolean) => void;
}

/**
 * 已内置页面的板块 id。
 * 不在此列表中的 id（CMS 新增的自定义模块）仍然渲染入口，
 * 但内容区会退化为占位页面，避免「点了没反应」。
 */
export const BUILTIN_SECTIONS: readonly string[] = [
  'videos',
  'articles',
  'gallery',
  'messages',
  'profile',
  'settings',
];

/** 内置板块的默认图标；CMS 上传自定义图标时优先使用自定义图标 */
const SECTION_ICONS: Record<string, LucideIcon> = {
  videos: Video,
  articles: FileText,
  gallery: Images,
  messages: MessageCircle,
  profile: UserRound,
  settings: Settings,
};

export function LeftSidebar({ activeSection, onSelectSection }: LeftSidebarProps) {
  const { title, config } = useSystemInfo();
  const logoUrl = publicFileUrl(config.logoUrl);
  const icpNo = (config.icpNo || '').trim();
  const policeNo = (config.policeNo || '').trim();
  const navItems = parseNav(config.navItems);
  const homeModuleKey = findModuleKeyBySection(navItems, 'videos') ?? 'videos';

  return (
    <aside
      aria-label="左侧主导航"
      className="fixed left-0 top-0 z-30 hidden h-screen w-20 select-none flex-col justify-between border-r border-app-border bg-app-card/85 px-2 pb-2 pt-2 backdrop-blur-xl md:flex lg:w-60 dark:bg-app-card/80"
    >
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        <button
          type="button"
          onClick={() => onSelectSection(homeModuleKey, true)}
          title={title || '返回首页'}
          className="flex w-full items-center justify-center gap-2 rounded-app px-2 py-2 text-left transition-colors hover:bg-app-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-primary lg:justify-start dark:hover:bg-white/5"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-app bg-app-surface text-app-primary dark:bg-white/5">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt="Logo"
                className="h-full w-full object-contain p-1 dark:brightness-0 dark:invert"
              />
            ) : (
              <Layers className="h-5 w-5" strokeWidth={1.8} />
            )}
          </span>
          <span className="hidden min-w-0 truncate text-[15px] font-semibold tracking-[-0.01em] text-app-text lg:block">
            {title}
          </span>
        </button>

        <div className="mx-2 hidden h-px shrink-0 bg-app-border lg:block" />

        <nav aria-label="板块导航" className="flex min-h-0 flex-col gap-2 overflow-y-auto">
          <p className="hidden px-2 pb-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-app-subtle lg:block">
            导航
          </p>
          {navItems.map((item) => {
            const { id, label, iconUrl } = item;
            const isActive = activeSection === id;
            const customIcon = navIconUrl({ iconUrl });
            const Icon = SECTION_ICONS[sectionKeyOf(item)] ?? LayoutGrid;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectSection(id, true)}
                title={label}
                aria-current={isActive ? 'page' : undefined}
                className={`group relative flex w-full flex-col items-center gap-2 rounded-app px-2 py-2 text-center transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-primary lg:flex-row lg:justify-start lg:text-left ${
                  isActive
                    ? 'bg-app-primary/10 text-app-text'
                    : 'text-app-muted hover:bg-app-surface hover:text-app-text dark:text-white/60 dark:hover:bg-white/5 dark:hover:text-white'
                }`}
              >
                {isActive && (
                  <span className="absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-full bg-app-primary" />
                )}
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-app transition-colors ${
                    isActive
                      ? 'bg-app-primary/15 text-app-primary dark:bg-app-primary/20'
                      : 'bg-app-surface text-app-muted group-hover:text-app-text dark:bg-white/5 dark:text-white/60'
                  }`}
                >
                  {customIcon ? (
                    <img
                      src={customIcon}
                      alt=""
                      aria-hidden="true"
                      loading="lazy"
                      className="h-5 w-5 object-contain dark:brightness-0 dark:invert"
                    />
                  ) : (
                    <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
                  )}
                </span>
                <span className="w-full truncate text-[10px] font-medium lg:flex-1 lg:text-[13px]">
                  {label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {(icpNo || policeNo) && (
        <div className="hidden shrink-0 flex-col gap-2 rounded-app border border-app-border bg-app-bg/60 p-2 lg:flex">
          <p className="px-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-app-subtle">
            站点信息
          </p>
          {icpNo && (
            <a
              href="https://beian.miit.gov.cn"
              target="_blank"
              rel="noopener noreferrer"
              title={`${icpNo}（点击前往工信部备案查询）`}
              className="group flex min-w-0 items-center gap-2 rounded-app px-2 py-1 text-app-subtle transition-colors hover:bg-app-surface hover:text-app-muted"
            >
              <img
                src={icpIcon}
                alt=""
                aria-hidden="true"
                className="h-3 w-3 shrink-0 opacity-60 transition-opacity group-hover:opacity-90"
              />
              <span className="truncate text-[10px] leading-none">{icpNo}</span>
            </a>
          )}
          {policeNo && (
            <a
              href="https://beian.mps.gov.cn"
              target="_blank"
              rel="noopener noreferrer"
              title={`${policeNo}（点击前往公安备案查询）`}
              className="group flex min-w-0 items-center gap-2 rounded-app px-2 py-1 text-app-subtle transition-colors hover:bg-app-surface hover:text-app-muted"
            >
              <img
                src={policeIcon}
                alt=""
                aria-hidden="true"
                className="h-3 w-3 shrink-0 opacity-60 transition-opacity group-hover:opacity-90"
              />
              <span className="truncate text-[10px] leading-none">{policeNo}</span>
            </a>
          )}
        </div>
      )}
    </aside>
  );
}
