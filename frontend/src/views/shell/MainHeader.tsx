import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { LayoutGrid, Moon, Rows3, Search, Sun, X } from 'lucide-react';
import { SWIFTUI_SMOOTH } from '../../lib/motion';
import { AccountMenu, type AccountMenuProps } from '../../components/AccountMenu';
import { CategoryBar } from '../../components/CategoryBar';
import { Tooltip } from '../../components/Tooltip';
import { useSystemInfo } from '../../lib/systemInfo';

interface MainHeaderProps {
  searchQuery: string;
  onChangeSearch: (value: string) => void;
  /** 移动端点击搜索图标进入独立搜索模块 */
  onOpenSearch: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  account: AccountMenuProps;
  /** 移动端首页（视频板块）：顶栏透明悬浮在视频上方 */
  overlay?: boolean;
  /** 移动端卡片模式：顶栏占据空间，且背景始终纯黑 */
  solidBlack?: boolean;
  /** 移动端首页：顶栏搜索旁显示视图切换按钮 */
  showViewToggle?: boolean;
  /** PC 沉浸模式：顶栏悬浮在视频上方，不占文档流位置 */
  pcImmersive?: boolean;
  /** 移动端视频沉浸流：导航显隐使用过渡动画 */
  chromeAnimated?: boolean;
  viewMode?: 'feed' | 'grid';
  onToggleViewMode?: () => void;
  /** PC 沉浸模式分类条：放顶栏左侧，与搜索框同排 */
  feedCategories?: string[];
  feedCategory?: string;
  onFeedCategoryChange?: (category: string) => void;
  playlistOpen?: boolean;
  onTogglePlaylist?: () => void;
}

export function MainHeader({
  searchQuery,
  onChangeSearch,
  onOpenSearch,
  isDark,
  onToggleTheme,
  account,
  overlay = false,
  solidBlack = false,
  showViewToggle = false,
  pcImmersive = false,
  chromeAnimated = false,
  viewMode = 'feed',
  onToggleViewMode,
  feedCategories = [],
  feedCategory = '全部',
  onFeedCategoryChange,
  playlistOpen = false,
  onTogglePlaylist,
}: MainHeaderProps) {
  const { title } = useSystemInfo();
  // 搜索框草稿：输入只改 draft，点搜索按钮 / Enter 才提交为真正的查询
  const [draft, setDraft] = useState(searchQuery);
  useEffect(() => setDraft(searchQuery), [searchQuery]);

  const submitSearch = () => onChangeSearch(draft.trim());
  const clearSearch = () => {
    setDraft('');
    onChangeSearch('');
  };

  const shellClass = pcImmersive
    ? 'fixed top-0 right-0 md:left-20 lg:left-60 z-40 bg-gradient-to-b from-black/65 via-black/25 to-transparent'
    : solidBlack
      ? 'sticky top-0 z-30 border-b border-white/10 bg-black/55 backdrop-blur-xl'
      : overlay
        ? 'fixed inset-x-0 top-0 z-30 bg-black/55 backdrop-blur-xl md:sticky md:z-20 md:border-b md:border-app-border md:bg-app-header/85 md:backdrop-blur-xl dark:md:bg-app-card/85'
        : 'sticky top-0 z-20 border-b border-app-border bg-app-header/85 backdrop-blur-xl';

  const iconClass = pcImmersive || solidBlack || overlay
    ? 'text-white hover:bg-white/15'
    : 'text-app-text hover:bg-app-surface dark:text-white/80 dark:hover:bg-white/10';

  return (
    <motion.header
      initial={chromeAnimated ? { y: -20, opacity: 0 } : false}
      animate={chromeAnimated ? { y: 0, opacity: 1 } : undefined}
      exit={chromeAnimated ? { y: -20, opacity: 0 } : undefined}
      transition={SWIFTUI_SMOOTH}
      className={`flex h-14 items-center justify-between gap-2 px-2 transition-colors duration-300 ease-out ${shellClass}`}
    >
      {/* Left: 移动端品牌 / PC 沉浸模式分类条（与搜索框同排） */}
      <div className="flex items-center gap-2 min-w-0">
        <span
          className={`md:hidden text-base font-semibold tracking-tight ${
            pcImmersive || overlay || solidBlack ? 'text-white drop-shadow' : 'text-app-text'
          }`}
        >
          {title}
        </span>
        {pcImmersive && (
          <CategoryBar
            bare
            overlay
            categories={feedCategories}
            value={feedCategory}
            label="视频分类"
            onChange={(item) => onFeedCategoryChange?.(item)}
            className="hidden min-w-0 md:block"
          />
        )}
      </div>

      {/* Center: 桌面端内联搜索框（移动端改为图标入口） */}
      <div className="hidden md:block flex-1 max-w-md">
        <div className="relative flex items-center">
          <Search className="w-4 h-4 text-app-muted absolute left-3.5 pointer-events-none" />
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                submitSearch();
              }
            }}
            placeholder="搜索视频、文章、作品或留言"
            aria-label="搜索内容"
            className={`h-9 w-full rounded-app border pl-9 pr-[4.5rem] text-[12px] transition-colors focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-primary sm:text-[13px] ${
              pcImmersive
                ? 'border-white/15 bg-white/15 text-white backdrop-blur-md placeholder:text-white/60 focus:bg-white/25'
                : 'border-app-border bg-app-filter text-app-text placeholder:text-app-muted'
            }`}
          />
          {draft && (
            <button
              type="button"
              onClick={clearSearch}
              aria-label="清空搜索"
              className="absolute right-10 flex h-5 w-5 items-center justify-center rounded-app text-app-muted transition-colors hover:text-app-text dark:hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={submitSearch}
            aria-label="搜索"
            title="搜索"
            className="absolute right-1.5 flex h-7 w-7 items-center justify-center rounded-app bg-app-primary text-app-primary-fg transition-opacity hover:opacity-90"
          >
            <Search className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Right: Playlist Toggle + Mobile Search Entry + View Toggle + Theme Toggle + Account */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        {pcImmersive && onTogglePlaylist && (
          <button
            type="button"
            onClick={onTogglePlaylist}
            aria-label={playlistOpen ? '收起播放列表' : '展开播放列表'}
            title={playlistOpen ? '收起播放列表' : '播放列表'}
            aria-pressed={playlistOpen}
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-app transition-colors ${
              playlistOpen
                ? 'bg-app-card text-app-text'
                : iconClass
            }`}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
        )}
        {showViewToggle && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={onToggleViewMode}
            aria-label={viewMode === 'feed' ? '切换到网格视图' : '切换到刷看视图'}
            className={`flex h-9 w-9 items-center justify-center rounded-app transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-primary md:hidden ${iconClass}`}
          >
            {viewMode === 'feed' ? (
              <Rows3 className="w-4 h-4" />
            ) : (
              <LayoutGrid className="w-4 h-4" />
            )}
          </motion.button>
        )}
        <Tooltip label="搜索" side="bottom">
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={onOpenSearch}
            aria-label="搜索"
            className={`flex h-9 w-9 items-center justify-center rounded-app transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-primary md:hidden ${iconClass}`}
          >
            <Search className="w-4 h-4" />
          </motion.button>
        </Tooltip>
        <Tooltip label={isDark ? '浅色外观' : '深色外观'} side="bottom">
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={onToggleTheme}
            aria-label={isDark ? '切换至浅色外观' : '切换至深色外观'}
            className={`hidden h-9 w-9 items-center justify-center rounded-app transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-primary md:flex ${iconClass}`}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </motion.button>
        </Tooltip>
        <AccountMenu {...account} overlay={pcImmersive || overlay || solidBlack} />
      </div>
    </motion.header>
  );
}
