/**
 * 设置模块的移动端独立组件：按手机设置页风格排版。
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Star,
  ChevronRight,
  Heart,
  Info,
  MessageCircle,
  UserRound,
} from 'lucide-react';
import type { ArticleItem, PhotoItem, VideoItem } from '../../types/content';
import { ResilientImage } from '../../components/ResilientImage';
import { SecondaryPage } from '../../components/SecondaryPage';
import { FavoritesMobileView } from '../profile/FavoritesMobileView';
import {
  LOGIN_REQUIRED_SETTING_KEYS,
  SettingDetail,
  type SettingKey,
} from './SettingsSection';
import { PortalNav } from '../shell/PortalNav';

interface SettingsMobileSectionProps {
  profileContent: ReactNode;
  messagesContent: ReactNode;
  profileFocusToken: number;
  profileName: string;
  profileHandle: string;
  profileBio: string;
  profileAvatar: string;
  isLoggedIn: boolean;
  onOpenEditProfile: () => void;
  onOpenFavorites: () => void;
  onOpenMessages: () => void;
  videos: VideoItem[];
  articles: ArticleItem[];
  photos: PhotoItem[];
  likedIds: string[];
  savedIds: string[];
  onToggleLike: (id: string) => void;
  onToggleSave: (id: string) => void;
}

type MobileDetailKey = SettingKey | 'likes' | 'favorites';

/** 移动端设置首页分组：常用内容与通用信息分开展示 */
const MOBILE_GROUPS = [
  {
    title: '内容',
    items: [
      { key: 'likes', label: '喜欢', description: '已喜欢的内容', Icon: Heart },
      { key: 'favorites', label: '收藏', description: '已收藏的内容', Icon: Star },
      { key: 'messages', label: '留言', description: '留言墙互动', Icon: MessageCircle },
    ],
  },
  {
    title: '通用',
    items: [
      { key: 'about', label: '关于', description: '客户端信息与联系方式', Icon: Info },
    ],
  },
] as const;

export function SettingsMobileSection({
  profileContent,
  messagesContent,
  profileFocusToken,
  profileName,
  profileHandle,
  profileBio,
  profileAvatar,
  isLoggedIn,
  onOpenEditProfile,
  onOpenFavorites,
  onOpenMessages,
  videos,
  articles,
  photos,
  likedIds,
  savedIds,
  onToggleLike,
  onToggleSave,
}: SettingsMobileSectionProps) {
  const [detailKey, setDetailKey] = useState<MobileDetailKey | null>(null);
  const rootRef = useRef<HTMLElement>(null);
  const profileSectionRef = useRef<HTMLDivElement>(null);
  const visibleGroups = MOBILE_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) => isLoggedIn || !LOGIN_REQUIRED_SETTING_KEYS.has(item.key)
    ),
  })).filter((group) => group.items.length > 0);

  const renderGroup = (group: (typeof visibleGroups)[number]) => (
    <section key={group.title} aria-label={group.title}>
      <h2 className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-app-subtle">
        {group.title}
      </h2>
      <div className="divide-y divide-app-border overflow-hidden rounded-app border-[0.5px] border-app-border bg-app-card dark:divide-app-border dark:bg-white/5">
        {group.items.map(({ key, label, description, Icon }) => {
          const count =
            key === 'likes'
              ? likedIds.length
              : key === 'favorites'
                ? savedIds.length
                : null;
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                if (key === 'likes' || key === 'favorites') onOpenFavorites();
                if (key === 'messages') onOpenMessages();
                setDetailKey(key);
              }}
              className="flex w-full items-center gap-2 p-2 text-left transition-colors hover:bg-app-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-primary active:bg-app-surface dark:hover:bg-white/10"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-app bg-app-surface text-app-text dark:bg-white/10 dark:text-white">
                <Icon className="h-4 w-4" strokeWidth={1.8} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-medium text-app-text">{label}</span>
                <span className="mt-1 block truncate text-[11px] text-app-subtle">
                  {description}
                </span>
              </span>
              {count !== null && (
                <span className="shrink-0 rounded-full bg-app-surface px-2 py-1 text-[10px] font-medium tabular-nums text-app-muted dark:bg-white/10">
                  {count}
                </span>
              )}
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-app-subtle" />
            </button>
          );
        })}
      </div>
    </section>
  );

  useEffect(() => {
    if (!profileFocusToken) return;
    setDetailKey(null);
    profileSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [profileFocusToken]);

  useEffect(() => {
    if (!isLoggedIn && detailKey && LOGIN_REQUIRED_SETTING_KEYS.has(detailKey)) {
      setDetailKey(null);
    }
  }, [isLoggedIn, detailKey]);

  if (detailKey) {
    return (
      <>
        <PortalNav />
        <SecondaryPage onBack={() => setDetailKey(null)}>
        {detailKey === 'likes' && (
          <FavoritesMobileView
            videos={videos}
            articles={articles}
            photos={photos}
            likedIds={likedIds}
            savedIds={savedIds}
            onToggleLike={onToggleLike}
            onToggleSave={onToggleSave}
            ids={likedIds}
            onToggle={onToggleLike}
            mode="like"
          />
        )}
        {detailKey === 'favorites' && (
          <FavoritesMobileView
            videos={videos}
            articles={articles}
            photos={photos}
            likedIds={likedIds}
            savedIds={savedIds}
            onToggleLike={onToggleLike}
            onToggleSave={onToggleSave}
            ids={savedIds}
            onToggle={onToggleSave}
            mode="favorite"
          />
        )}
        {detailKey === 'messages' && (
          <div className="p-2">{messagesContent}</div>
        )}
        {detailKey === 'about' && (
          <div className="rounded-app border-[0.5px] border-app-border bg-app-card dark:bg-white/5">
            <SettingDetail
              itemKey={detailKey}
              profileContent={profileContent}
              dense
              videos={videos}
              articles={articles}
              photos={photos}
              likedIds={likedIds}
              savedIds={savedIds}
              onToggleLike={onToggleLike}
              onToggleSave={onToggleSave}
            />
          </div>
        )}
        </SecondaryPage>
      </>
    );
  }

  return (
    <>
      <PortalNav />
      <section ref={rootRef} className="h-full w-full overflow-y-auto bg-app-bg pb-2">
        <div className="space-y-2 p-2">
          <header className="px-2 pt-2">
            <h1 className="text-[19px] font-semibold tracking-[-0.01em] text-app-text">设置</h1>
            <p className="mt-1 text-[12px] text-app-muted">管理账号、内容与客户端偏好</p>
          </header>

          {isLoggedIn && (
            <button
              type="button"
              aria-label="编辑个人资料"
              onClick={onOpenEditProfile}
              className="flex w-full items-center gap-2 rounded-app border-[0.5px] border-app-border bg-app-card p-2 text-left transition-colors hover:bg-app-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-primary dark:bg-white/5 dark:hover:bg-white/10"
            >
              <span className="h-14 w-14 shrink-0 overflow-hidden rounded-full bg-app-surface dark:bg-white/10">
                {profileAvatar ? (
                  <ResilientImage
                    src={profileAvatar}
                    alt={profileName || '用户'}
                    priority
                    fallbackTitle={profileName || '用户'}
                    className="h-full w-full"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-app-muted dark:text-white">
                    <UserRound className="h-6 w-6" />
                  </span>
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate text-[16px] font-semibold text-app-text">
                    {profileName || '用户'}
                  </span>
                  {profileHandle && (
                    <span className="shrink-0 rounded-app bg-app-surface px-2 py-1 text-[10px] text-app-muted dark:bg-white/10 dark:text-white/60">
                      {profileHandle}
                    </span>
                  )}
                </span>
                <span className="mt-1 block truncate text-[12px] text-app-subtle">
                  {profileBio || '这个人很神秘，还没有填写简介'}
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-app-subtle" />
            </button>
          )}

          {visibleGroups.filter((group) => group.title !== '通用').map(renderGroup)}

          <section ref={profileSectionRef} className="scroll-mt-2 space-y-2" aria-label="账号与通用">
            <h2 className="px-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-app-subtle">
              账号与通用
            </h2>
            {profileContent}
          </section>

          {visibleGroups.filter((group) => group.title === '通用').map(renderGroup)}
        </div>
      </section>
    </>
  );
}
