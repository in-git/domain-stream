/**
 * 小诺 Snowy 后端对接层
 * 默认通过 Vite 代理 /snowy/* -> http://localhost:91/*，可由 VITE_SNOWY_BASE_URL 覆盖
 * 登录采用 SM2 加密密码，token 通过请求头 `token` 传递（与 snowy-admin-web 一致）
 */
import { sm2 } from 'sm-crypto';
import type {
  ArticleItem,
  DashboardPayload,
  ImageTextItem,
  UserProfile,
  VideoItem,
} from '../types/cms.ts';

/** 请求后端前缀：默认走同源 /snowy 代理，部署时可用 VITE_SNOWY_BASE_URL 覆盖 */
export const SNOWY_BASE = (import.meta.env.VITE_SNOWY_BASE_URL || '/snowy').replace(/\/+$/, '');

/** 把后端接口路径拼上统一前缀 */
export function snowyUrl(path: string): string {
  return `${SNOWY_BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

/** 配置里存的是纯后端路径，展示时补上当前 SNOWY_BASE */
export function previewFileUrl(raw?: string): string {
  const value = (raw || '').trim();
  if (!value || /^(https?:|blob:|data:)/i.test(value)) return value;
  if (SNOWY_BASE.startsWith('/') && value.startsWith(`${SNOWY_BASE}/`)) return value;
  if (value.startsWith('/snowy/')) {
    return SNOWY_BASE === '/snowy' ? value : `${SNOWY_BASE}${value.slice('/snowy'.length)}`;
  }
  return snowyUrl(value.startsWith('/') ? value : `/${value}`);
}

const TOKEN_KEY = 'TOKEN';
export const USER_INFO_KEY = 'USER_INFO';
export const MENU_KEY = 'MENU';
// 与 snowy-admin-web/src/utils/smCrypto.js 保持一致的国密公钥与模式
const SM2_PUBLIC_KEY =
  '04298364ec840088475eae92a591e01284d1abefcda348b47eb324bb521bb03b0b2a5bc393f6b71dabb8f15c99a0050818b56b23f31743b93df9cf8948f15ddb54';
const SM2_CIPHER_MODE = 1;

export function sm2Encrypt(text: string): string {
  return sm2.doEncrypt(text, SM2_PUBLIC_KEY, SM2_CIPHER_MODE);
}

export function getSnowyToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setSnowyToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
}

interface SnowyResponse<T> {
  code: number;
  msg: string;
  data: T;
  traceId?: string;
}

/**
 * 需要重新登录的业务码，与 snowy-admin-web/src/utils/codeHandler.js 的 RELOGIN_CODES 对齐。
 * sa-token 的 NotLoginException（token 过期 / 被顶下线 / 被踢下线）统一返回 401；
 * 1011007 / 1011008 为 Snowy 约定的其它需要重登的业务码。
 */
const RELOGIN_CODES = [401, 1011007, 1011008];

/** 鉴权失败（token 失效/未登录/被顶下线），仅此类错误才应清除本地登录态 */
export class SnowyAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnowyAuthError';
  }
}

type AuthExpiredHandler = (reason: string) => void;
const authExpiredHandlers = new Set<AuthExpiredHandler>();
// 同一波并发请求可能同时命中重登码，避免重复清缓存/通知/弹多层提示
let reloginInFlight = false;

/**
 * 注册「鉴权失效」全局回调：一旦任一请求命中重登码，App 据此强制回到登录页。
 * 返回取消注册函数。
 */
export function onAuthExpired(handler: AuthExpiredHandler): () => void {
  authExpiredHandlers.add(handler);
  return () => authExpiredHandlers.delete(handler);
}

/** 是否是"被顶下线/被踢下线"类消息，用于给登录页更明确的提示 */
function isKickedMessage(msg: string): boolean {
  return /顶下线|踢下线|顶号|已在.*登录|重复登录|kick|be kicked|replaced/i.test(msg);
}

/**
 * 统一的鉴权失效处理：清理全部登录缓存并通知上层回到登录页。
 * 由请求层在命中 RELOGIN_CODES 时调用；清缓存动作幂等，多次触发无副作用。
 */
function forceRelogin(msg: string): SnowyAuthError {
  const reason = isKickedMessage(msg)
    ? '您的账号已在其他设备登录，当前会话已被顶下线，请重新登录'
    : msg || '登录已失效，请重新登录';
  if (!reloginInFlight) {
    reloginInFlight = true;
    // 暂存原因供登录页提示（clearSnowyLoginCache 不清 sessionStorage）
    try {
      sessionStorage.setItem('AUTH_EXPIRED_REASON', reason);
    } catch {
      // ignore
    }
    clearSnowyLoginCache();
    authExpiredHandlers.forEach((handler) => {
      try {
        handler(reason);
      } catch {
        // 单个订阅者异常不影响其它订阅者与错误抛出
      }
    });
    // 重置标志：留一个宏任务窗口，合并同一波并发请求的重复触发
    window.setTimeout(() => {
      reloginInFlight = false;
    }, 0);
  }
  return new SnowyAuthError(reason);
}

/**
 * Snowy 底层原始请求：自动带 token，返回未解包的 Response。
 * 供二进制下载 / multipart 上传等 snowyRequest 无法处理的场景使用。
 */
export async function snowyFetch(
  path: string,
  options: RequestInit & { skipAuth?: boolean } = {}
): Promise<Response> {
  const { skipAuth, ...init } = options;
  const headers: Record<string, string> = {
    ...((init.headers as Record<string, string>) || {}),
  };
  const token = getSnowyToken();
  if (token && !skipAuth) {
    headers.token = token;
  }
  return fetch(snowyUrl(path), { ...init, headers });
}

/** Snowy 统一请求：自动带 token，解包 {code,msg,data} */
export async function snowyRequest<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean } = {}
): Promise<T> {
  const { skipAuth, ...init } = options;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init.headers as Record<string, string>) || {}),
  };
  const res = await snowyFetch(path, { ...init, headers, skipAuth });
  let payload: SnowyResponse<T>;
  try {
    payload = await res.json();
  } catch {
    throw new Error(`请求失败 (${res.status})：响应格式异常`);
  }
  if (RELOGIN_CODES.includes(payload.code)) {
    // 被顶下线 / 登录失效：清缓存 + 通知 App 强制回登录页，即使调用方 catch 了错误
    throw forceRelogin(payload.msg);
  }
  if (payload.code !== 200) {
    throw new Error(payload.msg || `请求失败 (${res.status})`);
  }
  return payload.data;
}

const get = <T>(path: string, params?: Record<string, unknown>) => {
  const query = params
    ? '?' +
      Object.entries(params)
        .filter(([, v]) => v !== undefined && v !== null && v !== '')
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
        .join('&')
    : '';
  return snowyRequest<T>(path + query);
};
const post = <T>(path: string, body: unknown) =>
  snowyRequest<T>(path, { method: 'POST', body: JSON.stringify(body) });

/* ------------------------------------------------------------------ */
/* 登录                                                                 */
/* ------------------------------------------------------------------ */

export interface SnowyLoginResult {
  token: string;
}

/** 账号密码登录（密码 SM2 加密），返回 token */
export async function snowyLogin(account: string, password: string): Promise<string> {
  const data = await post<string>('/auth/b/doLogin', {
    account,
    password: sm2Encrypt(password),
    validCode: '',
    validCodeReqNo: '',
    // 指定独立设备类型，避免与 PC 端后台（snowy-admin-web）互踢顶号
    device: 'APP',
  });
  return data;
}

/* ------------------------------------------------------------------ */
/* 文件上传（复用小诺 /dev/file/uploadLocalReturnUrl）                   */
/* ------------------------------------------------------------------ */

/** 把后端返回的地址统一规范化为当前 SNOWY_BASE 下的可访问地址 */
export function normalizeFileUrl(raw?: string): string {
  const value = (raw || '').split('|')[0].trim();
  if (!value) return '';
  try {
    const u = new URL(value, window.location.origin);
    // 外部素材直链原样返回；后端地址（含 /api 前缀）继续走统一前缀
    if (
      u.origin !== window.location.origin &&
      /^https?:$/.test(u.protocol) &&
      !u.pathname.startsWith('/api/')
    ) {
      return value;
    }
    // 已经是当前前缀，避免重复拼接
    if (SNOWY_BASE.startsWith('/') && u.pathname.startsWith(`${SNOWY_BASE}/`)) return value;
    // 历史 /snowy 地址按当前部署前缀重写
    if (u.pathname.startsWith('/snowy/')) {
      return `${SNOWY_BASE}${u.pathname.slice('/snowy'.length)}${u.search}`;
    }
    const path = u.pathname.replace(/^\/api/, '');
    return `${SNOWY_BASE}${path}${u.search}`;
  } catch {
    return value;
  }
}

/**
 * 上传文件到小诺文件服务（本地引擎，返回可访问 URL）
 * @param file 文件
 * @param onProgress 上传进度回调（0-100）
 * @param imageOnly 是否走"仅图片"校验接口
 * @param bizType 库类型：USER 用户文件（默认）/ MATERIAL 素材库
 * @param categoryCode 通用分类编码（BIZ_CATEGORY.CODE），仅素材库有效
 */
export function snowyUpload(
  file: File,
  onProgress?: (percent: number) => void,
  imageOnly = false,
  bizType: 'USER' | 'MATERIAL' = 'USER',
  categoryCode?: string
): Promise<{ url: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const base =
      bizType === 'MATERIAL'
        ? snowyUrl('/dev/file/uploadMaterialReturnUrl')
        : snowyUrl('/dev/file/uploadLocalReturnUrl'); // 本地引擎统一接口（图片类型由前端校验）
    const endpoint =
      bizType === 'MATERIAL' && categoryCode
        ? `${base}?categoryCode=${encodeURIComponent(categoryCode)}`
        : base;
    xhr.open('POST', endpoint);
    const token = getSnowyToken();
    if (token) xhr.setRequestHeader('token', token);
    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
      }
    };
    xhr.onload = () => {
      let payload: SnowyResponse<string>;
      try {
        payload = JSON.parse(xhr.responseText);
      } catch {
        reject(new Error('解析上传响应失败'));
        return;
      }
      if (RELOGIN_CODES.includes(payload.code)) {
        reject(forceRelogin(payload.msg));
        return;
      }
      if (xhr.status >= 200 && xhr.status < 300 && payload.code === 200) {
        onProgress?.(100);
        resolve({ url: normalizeFileUrl(payload.data) });
      } else {
        reject(new Error(payload.msg || `上传失败 (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error('网络异常，上传中断'));
    const form = new FormData();
    form.append('file', file);
    xhr.send(form);
  });
}

/** 退出登录 */
export async function snowyLogout(): Promise<void> {
  try {
    await get<void>('/auth/b/doLogout');
  } catch {
    // ignore
  }
}

/* ------------------------------------------------------------------ */
/* 动态路由 / 用户信息（对齐 snowy-admin-web 的 MENU / USER_INFO 缓存）  */
/* ------------------------------------------------------------------ */

/** 小诺后端返回的菜单节点（模块/目录/菜单通用结构） */
export interface SnowyMenu {
  id: string;
  parentId?: string;
  name?: string;
  title: string;
  code?: string;
  category?: 'MODULE' | 'MENU';
  module?: string;
  menuType?: 'CATALOG' | 'MENU' | 'LINK' | 'IFRAME';
  path: string;
  component?: string;
  icon?: string;
  visible?: string;
  sortCode?: number;
  children?: SnowyMenu[];
  meta?: {
    title?: string;
    icon?: string;
    type?: string;
    hidden?: boolean;
    affix?: boolean;
    [key: string]: unknown;
  };
}

/** 小诺登录用户信息（只声明私域工作台用到的字段） */
export interface SnowyLoginUser {
  id: string;
  account: string;
  name: string;
  nickname?: string | null;
  avatar?: string | null;
  email?: string | null;
  phone?: string | null;
  orgName?: string | null;
  positionName?: string | null;
  signature?: string | null;
  /** 扩展信息（JSON 字符串，个人简介存于其中的 bio 字段） */
  extJson?: string | null;
  lastLoginTime?: string | null;
  latestLoginTime?: string | null;
  buttonCodeList?: string[];
  roleCodeList?: string[];
  permissionCodeList?: string[];
  [key: string]: unknown;
}

/** 拉取当前登录用户的菜单树（GET /sys/userCenter/loginMenu） */
export function snowyLoginMenu(): Promise<SnowyMenu[]> {
  return get<SnowyMenu[]>('/sys/userCenter/loginMenu');
}

/** 拉取当前登录用户信息（GET /auth/b/getLoginUser） */
export function snowyGetLoginUser(): Promise<SnowyLoginUser> {
  return get<SnowyLoginUser>('/auth/b/getLoginUser');
}

function readCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function writeCache(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore
  }
}

export function getCachedMenu(): SnowyMenu[] | null {
  return readCache<SnowyMenu[]>(MENU_KEY);
}
export function cacheMenu(menus: SnowyMenu[]): void {
  writeCache(MENU_KEY, menus);
}
export function getCachedUserInfo(): SnowyLoginUser | null {
  return readCache<SnowyLoginUser>(USER_INFO_KEY);
}
export function cacheUserInfo(user: SnowyLoginUser): void {
  writeCache(USER_INFO_KEY, user);
}

/** 退出登录时清理全部登录缓存（对齐 snowy-admin-web 的 clearLoginCache） */
export function clearSnowyLoginCache(): void {
  try {
    [TOKEN_KEY, USER_INFO_KEY, MENU_KEY, 'SNOWY_ACCOUNT', 'PERMISSIONS', 'ACTIVE_MODULE'].forEach(
      (key) => localStorage.removeItem(key)
    );
  } catch {
    // ignore
  }
}

/** 从扩展信息 JSON 中解析个人简介 */
function parseBioFromExtJson(extJson?: string | null): string {
  if (!extJson) return '';
  try {
    const parsed = typeof extJson === 'string' ? JSON.parse(extJson) : extJson;
    return typeof parsed?.bio === 'string' ? parsed.bio : '';
  } catch {
    return '';
  }
}

/** 把小诺真实用户信息映射为私域工作台的 UserProfile */
export function userProfileFromSnowy(raw: SnowyLoginUser, defaultModule: string = 'dashboard'): UserProfile {
  return {
    id: raw.id,
    account: raw.account,
    email: raw.email || `${raw.account}@snowy.local`,
    name: raw.nickname || raw.name || raw.account,
    nickname: raw.nickname || undefined,
    avatarUrl: raw.avatar || '/src/assets/images/avatar_admin_lin_1795026084667.jpg',
    bio: parseBioFromExtJson(raw.extJson),
    defaultModule: (defaultModule as UserProfile['defaultModule']) || 'dashboard',
    lastLoginAt: raw.latestLoginTime || raw.lastLoginTime || new Date().toISOString(),
    buttonCodeList: raw.buttonCodeList || [],
    roleCodeList: raw.roleCodeList || [],
    permissionCodeList: raw.permissionCodeList || [],
  };
}

/** 更新当前登录用户的基本信息（昵称/姓名/签名简介），写入 Snowy 后端 */
export function snowyUpdateUserInfo(payload: {
  id: string;
  name: string;
  nickname: string;
  extJson?: string;
}): Promise<void> {
  return post<void>('/sys/userCenter/updateUserInfo', payload);
}

/** 根据登录 token 构造 UserProfile（小诺无访客看板概念，用登录账号生成基础信息） */
export function buildUserProfile(account: string): UserProfile {
  const isAdmin = account === 'superAdmin';
  return {
    id: account,
    email: `${account}@snowy.local`,
    name: isAdmin ? '超级管理员' : account,
    avatarUrl: '/src/assets/images/avatar_admin_lin_1795026084667.jpg',
    bio: '通过小诺 Snowy 统一认证登录',
    defaultModule: 'dashboard',
    lastLoginAt: new Date().toISOString(),
    account,
    buttonCodeList: [],
    roleCodeList: [],
  };
}

/* ------------------------------------------------------------------ */
/* 首页访客数据（小诺 biz/visitor 接口，已在后端放行无需登录）           */
/* ------------------------------------------------------------------ */

/** 拉取首页访客聚合数据（对齐 DashboardPayload） */
export function snowyVisitorDashboard(): Promise<DashboardPayload> {
  return get<DashboardPayload>('/biz/visitor/dashboard');
}

/* ------------------------------------------------------------------ */
/* 字段映射：小诺实体 <-> cms 模型                                      */
/* ------------------------------------------------------------------ */

interface SnowyPage<T> {
  records: T[];
  total: number;
  size: number;
  current: number;
  pages: number;
}

/** 后端 DRAFT 在界面上显示为「私密」：客户端公开接口只查 PUBLISHED，DRAFT 内容对客户端不可见 */
function toStatus(s?: string): 'published' | 'draft' {
  return s === 'PUBLISHED' ? 'published' : 'draft';
}
function fromStatus(s?: string): string {
  return s === 'published' ? 'PUBLISHED' : 'DRAFT';
}
function fmtDate(v?: string | null): string {
  return v ? new Date(v).toISOString() : new Date().toISOString();
}
function parseDuration(s?: string | null): number {
  if (!s) return 0;
  const parts = s.split(':').map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}
function parseExtObject(extJson?: string | null): Record<string, unknown> {
  if (!extJson) return {};
  try {
    const parsed = typeof extJson === 'string' ? JSON.parse(extJson) : extJson;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}
function parseResolution(s?: string | null): { width: number; height: number } | null {
  if (!s) return null;
  const match = String(s).match(/(\d+)\s*[×xX*]\s*(\d+)/);
  if (!match) return null;
  const width = Number(match[1]);
  const height = Number(match[2]);
  return width > 0 && height > 0 ? { width, height } : null;
}
function numberFrom(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}
function parseImages(s?: string | null): string[] {
  if (!s) return [];
  try {
    const val = JSON.parse(s);
    return Array.isArray(val) ? val.map(String) : [];
  } catch {
    return s.split(',').filter(Boolean);
  }
}

interface SnowyVideo {
  id?: string;
  title?: string;
  cover?: string;
  videoUrl?: string;
  duration?: string;
  summary?: string;
  category?: string;
  tags?: string;
  status?: string;
  publishTime?: string;
  viewCount?: number;
  likeCount?: number;
  commentCount?: number;
  isTop?: string;
  isRecommend?: string;
  sortCode?: number;
  remark?: string;
  extJson?: string;
  createUser?: string;
  createTime?: string;
  updateTime?: string;
}
interface SnowyArticle {
  id?: string;
  title?: string;
  cover?: string;
  summary?: string;
  content?: string;
  category?: string;
  tags?: string;
  author?: string;
  source?: string;
  status?: string;
  publishTime?: string;
  viewCount?: number;
  likeCount?: number;
  commentCount?: number;
  isTop?: string;
  isRecommend?: string;
  sortCode?: number;
  remark?: string;
  extJson?: string;
  createUser?: string;
  createTime?: string;
  updateTime?: string;
}
interface SnowyGraphic {
  id?: string;
  title?: string;
  cover?: string;
  images?: string;
  summary?: string;
  content?: string;
  category?: string;
  tags?: string;
  status?: string;
  publishTime?: string;
  viewCount?: number;
  likeCount?: number;
  commentCount?: number;
  isTop?: string;
  isRecommend?: string;
  sortCode?: number;
  remark?: string;
  extJson?: string;
  createUser?: string;
  createTime?: string;
  updateTime?: string;
}

function videoFromSnowy(v: SnowyVideo): VideoItem {
  const ext = parseExtObject(v.extJson);
  const resolutionFromExt = typeof ext.resolution === 'string' ? ext.resolution : '';
  const size = parseResolution(resolutionFromExt);
  return {
    id: String(v.id || ''),
    title: v.title || '',
    description: v.summary || '',
    category: v.category || '',
    videoUrl: v.videoUrl || '',
    coverUrl: v.cover || '',
    durationSec: numberFrom(ext.durationSec, parseDuration(v.duration)),
    resolution:
      resolutionFromExt ||
      (numberFrom(ext.width, 0) && numberFrom(ext.height, 0)
        ? `${numberFrom(ext.width, 0)}×${numberFrom(ext.height, 0)}`
        : size
          ? `${size.width}×${size.height}`
          : ''),
    fileSizeBytes: numberFrom(ext.fileSizeBytes, 0),
    views: v.viewCount || 0,
    completionRate: 0,
    status: toStatus(v.status),
    authorId: v.createUser || '',
    authorName: v.createUser || '',
    createdAt: fmtDate(v.createTime),
    updatedAt: fmtDate(v.updateTime),
    tags: v.tags,
    likes: v.likeCount,
    comments: v.commentCount,
    publishTime: v.publishTime,
    isTop: v.isTop,
    isRecommend: v.isRecommend,
    sortCode: v.sortCode,
    remark: v.remark,
    extJson: v.extJson || undefined,
  };
}
function articleFromSnowy(a: SnowyArticle): ArticleItem {
  const content = a.content || '';
  return {
    id: String(a.id || ''),
    title: a.title || '',
    summary: a.summary || '',
    content,
    category: a.category || '',
    coverUrl: a.cover || '',
    wordCount: content.length,
    readTimeMin: Math.max(1, Math.ceil(content.length / 400)),
    views: a.viewCount || 0,
    avgReadRate: 0,
    status: toStatus(a.status),
    authorId: a.createUser || '',
    authorName: a.author || a.createUser || '',
    createdAt: fmtDate(a.createTime),
    updatedAt: fmtDate(a.updateTime),
    tags: a.tags,
    source: a.source,
    likes: a.likeCount,
    comments: a.commentCount,
    publishTime: a.publishTime,
    isTop: a.isTop,
    isRecommend: a.isRecommend,
    sortCode: a.sortCode,
    remark: a.remark,
  };
}
function graphicFromSnowy(g: SnowyGraphic): ImageTextItem {
  return {
    id: String(g.id || ''),
    title: g.title || '',
    body: g.content || g.summary || '',
    category: g.category || '',
    images: parseImages(g.images),
    views: g.viewCount || 0,
    likes: g.likeCount || 0,
    status: toStatus(g.status),
    authorId: g.createUser || '',
    authorName: g.createUser || '',
    createdAt: fmtDate(g.createTime),
    updatedAt: fmtDate(g.updateTime),
    coverUrl: g.cover,
    description: g.summary,
    tags: g.tags,
    comments: g.commentCount,
    publishTime: g.publishTime,
    isTop: g.isTop,
    isRecommend: g.isRecommend,
    sortCode: g.sortCode,
    remark: g.remark,
  };
}

/* ------------------------------------------------------------------ */
/* 业务模块 CRUD（page / add / edit / delete / detail）                 */
/* ------------------------------------------------------------------ */

/** 单页请求条数：统一使用常规分页大小，不再一次性拉大页 */
const PAGE_SIZE = 20;

/** Snowy 后端排序校验按小写枚举值比较，请求统一发小写 */
function lowerSortOrder<T extends Record<string, unknown>>(params: T): T {
  if (typeof params.sortOrder === 'string') {
    return { ...params, sortOrder: params.sortOrder.toLowerCase() };
  }
  return params;
}

/** 逐页拉取模块全部数据，避免一次性请求过大分页 */
async function fetchAll<T>(module: string, params: Record<string, unknown> = {}): Promise<T[]> {
  const all: T[] = [];
  for (let current = 1; ; current++) {
    const page = await get<SnowyPage<T>>(`/biz/${module}/page`, lowerSortOrder({
      current,
      size: PAGE_SIZE,
      sortField: 'createTime',
      sortOrder: 'DESCEND',
      ...params,
    }));
    const records = page?.records || [];
    all.push(...records);
    if (records.length < PAGE_SIZE || all.length >= (page?.total ?? all.length)) {
      break;
    }
  }
  return all;
}

/** 文本转图文预览参数：只渲染不落库，供 CMS 勾选后再保存 */
export interface GraphicPosterDraft {
  content: string;
  title?: string;
  nickname?: string;
  theme?: string;
}

export interface VideoPageQuery {
  current: number;
  size: number;
  searchKey?: string;
  category?: string;
  /** cms 状态：published / draft */
  status?: string;
  createUser?: string;
  /** 时间排序：DESCEND 最新优先，ASCEND 最早优先 */
  sortOrder?: 'DESCEND' | 'ASCEND';
}

export interface ArticlePageQuery {
  current: number;
  size: number;
  searchKey?: string;
  /** cms 状态：published / draft */
  status?: 'published' | 'draft';
  category?: string;
  createUser?: string;
  /** 时间排序：DESCEND 最新优先，ASCEND 最早优先 */
  sortOrder?: 'DESCEND' | 'ASCEND';
}

export interface GraphicPageQuery {
  current: number;
  size: number;
  searchKey?: string;
  /** cms 状态：published / draft */
  status?: 'published' | 'draft';
  category?: string;
  /** 时间排序：DESCEND 最新优先，ASCEND 最早优先 */
  sortOrder?: 'DESCEND' | 'ASCEND';
}

export interface SnowyBizApi {
  /** 文本转图文：调用后端渲染，返回图片地址列表 */
  renderGraphicPoster(draft: GraphicPosterDraft): Promise<string[]>;
  listVideoPage(query: VideoPageQuery): Promise<{ items: VideoItem[]; total: number }>;
  getVideo(id: string): Promise<VideoItem>;
  createVideo(payload: Partial<VideoItem>): Promise<void>;
  updateVideo(id: string, payload: Partial<VideoItem>): Promise<void>;
  deleteVideo(id: string): Promise<void>;
  deleteVideos(ids: string[]): Promise<void>;
  listArticles(query?: ArticlePageQuery): Promise<ArticleItem[]>;
  countArticles(query?: Omit<ArticlePageQuery, 'current' | 'size'>): Promise<number>;
  createArticle(payload: Partial<ArticleItem>): Promise<void>;
  updateArticle(id: string, payload: Partial<ArticleItem>): Promise<void>;
  deleteArticle(id: string): Promise<void>;
  deleteArticles(ids: string[]): Promise<void>;
  listImageTexts(query?: GraphicPageQuery): Promise<ImageTextItem[]>;
  createImageText(payload: Partial<ImageTextItem>): Promise<void>;
  updateImageText(id: string, payload: Partial<ImageTextItem>): Promise<void>;
  deleteImageText(id: string): Promise<void>;
  deleteImageTexts(ids: string[]): Promise<void>;
}

/** 三个模块共有的通用字段映射（cms 模型 -> 小诺 biz 参数） */
function commonPayload(
  p: Partial<VideoItem> | Partial<ArticleItem> | Partial<ImageTextItem>
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const src = p as Record<string, unknown>;
  const set = (to: string, from: string) => {
    if (src[from] !== undefined) out[to] = src[from];
  };
  set('title', 'title');
  set('cover', 'coverUrl');
  set('category', 'category');
  set('tags', 'tags');
  set('status', 'status');
  set('viewCount', 'views');
  set('likeCount', 'likes');
  set('commentCount', 'comments');
  set('publishTime', 'publishTime');
  set('isTop', 'isTop');
  set('isRecommend', 'isRecommend');
  set('sortCode', 'sortCode');
  set('remark', 'remark');
  // status 需要把 cms 的 published/draft 转成后端枚举
  if (out.status !== undefined) out.status = fromStatus(String(out.status));
  return out;
}

function videoPayload(p: Partial<VideoItem>) {
  const out = commonPayload(p);
  if (p.description !== undefined) out.summary = p.description;
  if (p.videoUrl !== undefined) out.videoUrl = p.videoUrl;
  if (p.durationSec !== undefined) {
    const h = Math.floor(p.durationSec / 3600);
    const m = Math.floor((p.durationSec % 3600) / 60);
    const s = p.durationSec % 60;
    out.duration = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  const ext = parseExtObject(p.extJson);
  const size = parseResolution(p.resolution);
  let extChanged = false;
  if (size) {
    ext.width = size.width;
    ext.height = size.height;
    extChanged = true;
  }
  if (p.resolution !== undefined) {
    ext.resolution = p.resolution;
    extChanged = true;
  }
  if (p.durationSec !== undefined) {
    ext.durationSec = p.durationSec;
    extChanged = true;
  }
  if (p.fileSizeBytes !== undefined) {
    ext.fileSizeBytes = p.fileSizeBytes;
    extChanged = true;
  }
  if (extChanged) out.extJson = JSON.stringify(ext);
  return out;
}
function articlePayload(p: Partial<ArticleItem>) {
  const out = commonPayload(p);
  if (p.summary !== undefined) out.summary = p.summary;
  if (p.content !== undefined) out.content = p.content;
  if (p.source !== undefined) out.source = p.source;
  return out;
}
function graphicPayload(p: Partial<ImageTextItem>) {
  const out = commonPayload(p);
  if (p.body !== undefined) out.content = p.body;
  if (p.description !== undefined) out.summary = p.description;
  if (p.images !== undefined) out.images = JSON.stringify(p.images);
  return out;
}

export const snowyBiz: SnowyBizApi = {
  async renderGraphicPoster(draft) {
    // 注意：BizPortalController 没有类级 @RequestMapping，
    // 方法上直接是 /public/graphics/...，不存在 /biz/portal 前缀
    return post<string[]>('/public/graphics/poster/preview', draft);
  },
  async listVideoPage(query) {
    const page = await get<SnowyPage<SnowyVideo>>('/biz/video/page', lowerSortOrder({
      current: query.current,
      size: query.size,
      searchKey: query.searchKey,
      category: query.category,
      status: query.status ? fromStatus(query.status) : undefined,
      createUser: query.createUser,
      sortField: query.sortOrder ? 'createTime' : undefined,
      sortOrder: query.sortOrder
    }));
    return {
      items: (page?.records || []).map(videoFromSnowy),
      total: page?.total || 0
    };
  },
  async getVideo(id) {
    const video = await get<SnowyVideo>('/biz/video/detail', { id });
    return videoFromSnowy(video);
  },
  createVideo(payload) {
    return post<void>('/biz/video/add', videoPayload(payload));
  },
  updateVideo(id, payload) {
    return post<void>('/biz/video/edit', { id, ...videoPayload(payload) });
  },
  deleteVideo(id) {
    return post<void>('/biz/video/delete', [{ id }]);
  },
  deleteVideos(ids) {
    return post<void>('/biz/video/delete', ids.map((id) => ({ id })));
  },

  async listArticles(query) {
    const rows = await fetchAll<SnowyArticle>('article', {
      searchKey: query?.searchKey,
      status: query?.status ? fromStatus(query.status) : undefined,
      category: query?.category,
      createUser: query?.createUser,
      sortField: query?.sortOrder ? 'createTime' : undefined,
      sortOrder: query?.sortOrder || 'DESCEND',
    });
    return rows.map(articleFromSnowy);
  },
  async countArticles(query) {
    const page = await get<SnowyPage<SnowyArticle>>('/biz/article/page', {
      current: 1,
      size: 1,
      status: query?.status ? fromStatus(query.status) : undefined,
      category: query?.category,
      createUser: query?.createUser,
      searchKey: query?.searchKey,
    });
    return page?.total || 0;
  },
  createArticle(payload) {
    return post<void>('/biz/article/add', articlePayload(payload));
  },
  updateArticle(id, payload) {
    return post<void>('/biz/article/edit', { id, ...articlePayload(payload) });
  },
  deleteArticle(id) {
    return post<void>('/biz/article/delete', [{ id }]);
  },
  deleteArticles(ids) {
    return post<void>('/biz/article/delete', ids.map((id) => ({ id })));
  },

  async listImageTexts(query) {
    const rows = await fetchAll<SnowyGraphic>('graphic', {
      searchKey: query?.searchKey,
      status: query?.status ? fromStatus(query.status) : undefined,
      category: query?.category,
      sortField: query?.sortOrder ? 'createTime' : undefined,
      sortOrder: query?.sortOrder || 'DESCEND',
    });
    return rows.map(graphicFromSnowy);
  },
  createImageText(payload) {
    return post<void>('/biz/graphic/add', graphicPayload(payload));
  },
  updateImageText(id, payload) {
    return post<void>('/biz/graphic/edit', { id, ...graphicPayload(payload) });
  },
  deleteImageText(id) {
    return post<void>('/biz/graphic/delete', [{ id }]);
  },
  deleteImageTexts(ids) {
    return post<void>('/biz/graphic/delete', ids.map((id) => ({ id })));
  },
};
