/**
 * 公共文件选择器
 * ------------------------------------------------------------------
 * 读取当前用户上传的全部文件，同时覆盖两个文件库：
 *   - USER     文件中心的用户文件
 *   - MATERIAL 素材中心的素材
 *
 * 用法：
 *   <FilePicker
 *     open={open}
 *     onClose={() => setOpen(false)}
 *     onSelect={(files) => ...}          // 返回选中的 DevFile[]
 *     multiple                            // 默认单选
 *     accept={['image', 'video']}         // 限定类型：预设 / MIME / 扩展名，不传则全部
 *     beforeUpload={convertToWebp}        // 可选：上传前转换（如转 WebP）
 *   />
 *
 * accept 支持：
 *   - 预设：'image' | 'video' | 'audio' | 'document' | 'all'
 *   - MIME：'image/png'、'video/mp4'
 *   - 扩展名：'.png'、'.mp4'、'.pdf'
 *
 * 返回的文件对象可用 fileCenter.ts 的 toOpenUrl / toStreamUrl 得到可访问地址。
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Search,
  Upload,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  fileCenterApi,
  FILE_CATEGORIES,
  isAudioFile,
  isImageFile,
  isVideoFile,
  toOpenUrl,
  uploadLibraryFile,
  uploadMaterial,
  type DevFile,
} from '../lib/fileCenter.ts';
import { categoryApi, type BizCategory } from '../lib/category.ts';
import { FileCard } from './FileCard.tsx';
import { UploadDialog, type UploadSubmitPayload } from './UploadDialog.tsx';
import { showToast } from './AppToast.tsx';
import { convertToWebp } from '../lib/api.ts';

type Library = 'ALL' | 'USER' | 'MATERIAL';
/** 预设类型 / MIME 类型 / 扩展名（如 .png）均可作为 accept 项 */
export type FileAccept =
  | 'image'
  | 'video'
  | 'audio'
  | 'document'
  | 'all'
  | (string & {});

const PAGE_SIZE = 24;

const LIBRARY_TABS: Array<{ value: Library; label: string }> = [
  { value: 'ALL', label: '全部文件' },
  { value: 'USER', label: '用户文件' },
  { value: 'MATERIAL', label: '素材库' },
];

interface FilePickerProps {
  open: boolean;
  onClose: () => void;
  /** 选中后回调；multiple 时为全部选中项，否则为单个元素数组 */
  onSelect: (files: DevFile[]) => void;
  /** 是否多选，默认 false（单选：单击替换选中项，双击确认） */
  multiple?: boolean;
  /** 限定可选文件类型，默认全部；可传单个或数组（预设 / MIME / 扩展名） */
  accept?: FileAccept | FileAccept[];
  /** 弹窗标题 */
  title?: string;
  /** 上传前转换文件（如前端转 WebP）；不传则原样上传 */
  beforeUpload?: (file: File) => Promise<File> | File;
  /** 允许上传新文件，默认 true */
  allowUpload?: boolean;
}


/** 单个 accept 规则的匹配 */
function matchesOne(file: DevFile, rule: FileAccept): boolean {
  const preset = (rule || '').toLowerCase();
  if (preset === 'all' || preset === '*' || preset === '*/*') return true;
  if (preset === 'image') return isImageFile(file);
  if (preset === 'video') return isVideoFile(file);
  if (preset === 'audio') return isAudioFile(file);
  if (preset === 'document') return (file.category || '') === 'DOC';

  const suffix = (file.suffix || '').toLowerCase().replace('.', '');
  // 扩展名规则，如 .png / png
  if (preset.startsWith('.')) return suffix === preset.slice(1);
  // MIME 规则，如 image/png；同时用后缀兜底（如 image/jpeg 匹配 jpg/jpeg）
  if (preset.includes('/')) {
    const subtype = preset.split('/')[1];
    if (subtype === '*') {
      if (preset.startsWith('image/')) return isImageFile(file);
      if (preset.startsWith('video/')) return isVideoFile(file);
      if (preset.startsWith('audio/')) return isAudioFile(file);
      return true;
    }
    if (subtype === 'jpeg') return suffix === 'jpg' || suffix === 'jpeg';
    return suffix === subtype;
  }
  // 直接写后缀，如 png / mp4
  return suffix === preset;
}

/** 多条 accept 规则取并集；空数组视为全部 */
function matchesAccept(file: DevFile, accept: FileAccept | FileAccept[] | undefined): boolean {
  if (!accept) return true;
  const rules = Array.isArray(accept) ? accept : [accept];
  if (rules.length === 0) return true;
  return rules.some((rule) => matchesOne(file, rule));
}

/** 单一预设类型可直接交给后端按 category 过滤；MIME/扩展名等仍在前端兜底 */
const ACCEPT_CATEGORY: Record<string, string> = {
  image: 'IMAGE',
  video: 'VIDEO',
  audio: 'AUDIO',
  document: 'DOC',
};

function acceptCategory(accept: FileAccept | FileAccept[] | undefined): string {
  if (!accept) return '';
  const rules = Array.isArray(accept) ? accept : [accept];
  if (rules.length !== 1) return '';
  return ACCEPT_CATEGORY[(rules[0] || '').toLowerCase()] || '';
}

/** 把 accept 转成 <input type=file> 的 accept 属性值（预设映射为 MIME 前缀） */
function acceptForInput(accept: FileAccept | FileAccept[] | undefined): string | undefined {
  if (!accept) return undefined;
  const rules = Array.isArray(accept) ? accept : [accept];
  if (rules.length === 0) return undefined;
  return rules
    .map((rule) =>
      ['image', 'video', 'audio'].includes(rule.toLowerCase())
        ? `${rule.toLowerCase()}/*`
        : rule === 'document'
          ? '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt'
          : rule
    )
    .join(',');
}

export function FilePicker({
  open,
  onClose,
  onSelect,
  multiple = false,
  accept = 'all',
  title = '选择文件',
  beforeUpload,
  allowUpload = true,
}: FilePickerProps) {
  // 默认打开素材库：后台挑素材绝大多数来自素材中心，全部文件作为备选
  const [library, setLibrary] = useState<Library>('MATERIAL');
  const [category, setCategory] = useState('');
  /** 素材分类（通用分类 MATERIAL 模块编码），仅在素材库有分类时展示 */
  const [categoryCode, setCategoryCode] = useState('');
  const [materialCategories, setMaterialCategories] = useState<BizCategory[]>([]);
  const [search, setSearch] = useState('');
  const [files, setFiles] = useState<DevFile[]>([]);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [pendingUploadFiles, setPendingUploadFiles] = useState<File[]>([]);
  /** 拖拽进入一律按素材上传；按钮在用户文件/全部文件页签仍走用户文件库 */
  const [uploadTarget, setUploadTarget] = useState<'USER' | 'MATERIAL'>('MATERIAL');
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const [reloadToken, setReloadToken] = useState(0);
  /** 已加载过的文件，翻页后仍能确认之前选中的文件 */
  const fileCache = useRef<Map<string, DevFile>>(new Map());
  const dragDepthRef = useRef(0);

  /** accept 限定单一类型时直接走后端分类过滤，前端不再显示冲突的类型筛选 */
  const lockedCategory = acceptCategory(accept);
  const effectiveCategory = lockedCategory || category;

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      // 服务端分页：一次只取当前页，全部文件不传 bizType 由后端合并排序
      const result = await fileCenterApi.page({
        current: page,
        size: PAGE_SIZE,
        category: effectiveCategory || undefined,
        categoryCode: library === 'MATERIAL' && categoryCode ? categoryCode : undefined,
        bizType: library === 'ALL' ? undefined : library,
        searchKey: search.trim() || undefined,
      });
      const records = (result?.records || []).filter((file) => matchesAccept(file, accept));
      records.forEach((file) => fileCache.current.set(file.id, file));
      setFiles(records);
      setTotal(result?.total ?? records.length);
    } catch (err) {
      setFiles([]);
      setTotal(0);
      setError(err instanceof Error ? err.message : '文件加载失败');
    } finally {
      setLoading(false);
    }
  }, [page, effectiveCategory, library, categoryCode, search, accept, reloadToken]);

  /** 加载素材模块的通用分类（逐页拉全量），无分类时筛选行不展示 */
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      try {
        const all: BizCategory[] = [];
        for (let current = 1; ; current++) {
          const result = await categoryApi.page({ current, size: 20 });
          const records = result?.records || [];
          all.push(...records);
          if (records.length < 20 || all.length >= (result?.total ?? all.length)) break;
          if (current >= 500) break;
        }
        if (cancelled) return;
        setMaterialCategories(
          all
            .filter((item) => item.module === 'MATERIAL' && (item.status || 'ENABLE') === 'ENABLE')
            .sort((a, b) => (a.sortCode ?? 0) - (b.sortCode ?? 0))
        );
      } catch {
        if (!cancelled) setMaterialCategories([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    void load();
    return undefined;
  }, [open, load]);

  useEffect(() => {
    if (!open) {
      setSelected([]);
      setSearch('');
      setCategory('');
      setCategoryCode('');
      setLibrary('MATERIAL');
      setPage(1);
      setUploadOpen(false);
      setPendingUploadFiles([]);
    }
  }, [open]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  function toggle(id: string) {
    setSelected((prev) => {
      if (!multiple) return prev.includes(id) ? [] : [id];
      return prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
    });
  }

  function confirmSelection() {
    const chosen = selected
      .map((id) => fileCache.current.get(id))
      .filter((file): file is DevFile => Boolean(file));
    if (!chosen.length) return;
    onSelect(chosen);
    onClose();
  }

  /** 打开上传弹窗；拖入的文件默认按素材上传并强制选分类 */
  function openUploadDialog(
    fileList?: FileList | File[],
    target: 'USER' | 'MATERIAL' = 'MATERIAL'
  ) {
    if (fileList?.length) setPendingUploadFiles(Array.from(fileList));
    setUploadTarget(target);
    setUploadOpen(true);
  }

  const uploadToMaterial = uploadTarget === 'MATERIAL';

  async function handleUploadSubmit(
    { files: pickedFiles, categoryCode, compress }: UploadSubmitPayload,
    onProgress: (percent: number) => void
  ): Promise<File[]> {
    const failed: File[] = [];
    const urls: string[] = [];
    for (let i = 0; i < pickedFiles.length; i++) {
      try {
        // 压缩开关是唯一入口：关闭时连调用方传入的 beforeUpload 也不执行
        let target = pickedFiles[i];
        if (compress) {
          target = await convertToWebp(target);
          if (beforeUpload) target = await beforeUpload(target);
        }
        const percent = (value: number) =>
          onProgress(Math.round(((i + value / 100) / pickedFiles.length) * 100));
        const { url } = uploadToMaterial
          ? await uploadMaterial(target, percent, categoryCode)
          : await uploadLibraryFile(target, 'USER', percent);
        urls.push(url);
      } catch {
        failed.push(pickedFiles[i]);
      }
    }
    if (urls.length) {
      // 新文件是最新的，回到第一页展示并刷新；素材上传后切到素材库，避免看不到新文件
      if (uploadToMaterial) {
        setLibrary('MATERIAL');
        setCategory('');
        setCategoryCode('');
      }
      setPage(1);
      setReloadToken((value) => value + 1);
      const bizType: 'USER' | 'MATERIAL' = uploadToMaterial ? 'MATERIAL' : 'USER';
      const fresh = await fileCenterApi.page({ size: Math.max(urls.length, 24), bizType });
      const uploaded = (fresh.records || []).filter((file) => urls.includes(toOpenUrl(file)));
      uploaded.forEach((file) => fileCache.current.set(file.id, file));
      if (uploaded.length) {
        const ids = uploaded.map((file) => file.id);
        setSelected((prev) => (multiple ? Array.from(new Set([...prev, ...ids])) : [ids[0]]));
      }
      showToast(
        uploadToMaterial ? `已上传 ${urls.length} 个素材` : `已上传 ${urls.length} 个文件`,
        'success'
      );
    }
    return failed;
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100010] flex items-center justify-center bg-black/50 px-4 py-4"
      onDragEnter={(event) => {
        if (uploadOpen) return;
        const hasFiles = Array.from(event.dataTransfer.types || []).includes('Files');
        if (!hasFiles) return;
        event.preventDefault();
        dragDepthRef.current += 1;
        setDragging(true);
      }}
      onDragOver={(event) => {
        if (uploadOpen) return;
        const hasFiles = Array.from(event.dataTransfer.types || []).includes('Files');
        if (hasFiles) event.preventDefault();
      }}
      onDragLeave={() => {
        if (uploadOpen) return;
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
        if (dragDepthRef.current === 0) setDragging(false);
      }}
      onDrop={(event) => {
        if (uploadOpen) return;
        event.preventDefault();
        dragDepthRef.current = 0;
        setDragging(false);
        if (event.dataTransfer.files?.length) {
          openUploadDialog(event.dataTransfer.files, 'MATERIAL');
        }
      }}
    >
      {dragging && !uploadOpen && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-[#0071E3]/8 backdrop-blur-[1px]">
          <div className="flex flex-col items-center gap-2 rounded-2xl bg-white/95 px-7 py-6 shadow-[0_20px_60px_rgba(0,0,0,0.18)] ring-1 ring-[#0071E3]/20">
            <UploadCloud className="w-8 h-8 text-[#0071E3]" strokeWidth={1.6} />
            <span className="text-[14px] font-medium text-[#1D1D1F]">
              松开鼠标，选择分类后上传素材
            </span>
            <span className="text-[11px] text-[#86868B]">支持图片、视频、音频与文档</span>
          </div>
        </div>
      )}
      <div className="w-full max-w-[min(1440px,96vw)] h-[min(94vh,1000px)] flex flex-col bg-white rounded-2xl shadow-[0_40px_120px_rgba(0,0,0,0.45)] border border-[#E5E5EA] overflow-hidden">
        {/* 头部 */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5E5EA]">
          <div>
            <h3 className="text-[16px] font-semibold text-[#1D1D1F] flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-[#0071E3]" />
              {title}
            </h3>
            <p className="mt-0.5 text-[11px] text-[#86868B]">
              包含文件中心的用户文件与素材中心的素材 · 单击选择，双击确认
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#86868B] hover:bg-[#F5F5F7]"
            title="关闭"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 工具栏 */}
        <div className="flex flex-wrap items-center gap-2 px-5 py-3 border-b border-[#E5E5EA] bg-[#FAFAFC]">
          <div className="flex items-center p-0.5 rounded-lg bg-[#EDEDF1]">
            {LIBRARY_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => {
                  setLibrary(tab.value);
                  // 素材分类只在素材库维度有效，切到其他库时清空避免结果为空
                  if (tab.value !== 'MATERIAL') setCategoryCode('');
                  setPage(1);
                }}
                className={`px-2.5 py-1 rounded-md text-[12px] transition-colors ${
                  library === tab.value
                    ? 'bg-white text-[#1D1D1F] shadow-sm'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#86868B]" />
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="搜索文件名"
              className="h-8 w-40 pl-7 pr-2 rounded-lg border border-[#D2D2D7] bg-white text-[12px] outline-none focus:border-[#0071E3]"
            />
          </div>

          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="h-8 px-2 rounded-lg border border-[#D2D2D7] bg-white text-[#6E6E73] hover:text-[#1D1D1F] disabled:opacity-50"
            title="刷新"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>

          {allowUpload && (
            <label className="ml-auto h-8 px-3 rounded-lg bg-[#0071E3] text-white text-[12px] font-medium flex items-center gap-1.5 cursor-pointer hover:bg-[#0077ED]">
              <input
                type="file"
                className="hidden"
                multiple={multiple}
                accept={acceptForInput(accept)}
                onChange={(event) => {
                  const picked = Array.from(event.target.files || []);
                  event.target.value = '';
                  if (!picked.length) return;
                  openUploadDialog(picked, library === 'MATERIAL' ? 'MATERIAL' : 'USER');
                }}
              />
              <Upload className="w-3.5 h-3.5" />
              {library === 'MATERIAL' ? '上传素材' : '上传新文件'}
            </label>
          )}
        </div>

        {/* 文件类型单选组：accept 已限定类型时隐藏，避免出现互相冲突的筛选 */}
        {!lockedCategory && (
          <div
            role="radiogroup"
            aria-label="按文件类型筛选"
            className="flex flex-wrap items-center gap-1.5 px-5 py-2.5 border-b border-[#E5E5EA] bg-white"
          >
            <span className="mr-1 text-[12px] text-[#86868B]">文件类型</span>
            {[{ value: '', label: '全部' }, ...FILE_CATEGORIES].map((item) => {
              const active = category === item.value;
              return (
                <button
                  key={item.value || 'all'}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    setCategory(item.value);
                    setPage(1);
                  }}
                  className={`h-7 px-2.5 rounded-lg text-[12px] transition-colors ${
                    active
                      ? 'bg-[#0071E3]/10 text-[#0071E3] font-medium'
                      : 'text-[#6E6E73] hover:bg-[#F5F5F7] hover:text-[#1D1D1F]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        )}

        {/* 素材分类单选组：仅在选择素材库且存在素材分类时出现 */}
        {library === 'MATERIAL' && materialCategories.length > 0 && (
          <div
            role="radiogroup"
            aria-label="按素材分类筛选"
            className="flex flex-wrap items-center gap-1.5 px-5 py-2.5 border-b border-[#E5E5EA] bg-white"
          >
            <span className="mr-1 text-[12px] text-[#86868B]">素材分类</span>
            {[{ id: '__all__', code: '', name: '全部' }, ...materialCategories].map((item) => {
              const value = item.code || '';
              const active = categoryCode === value;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    setCategoryCode(value);
                    setPage(1);
                  }}
                  className={`h-7 px-2.5 rounded-lg text-[12px] transition-colors ${
                    active
                      ? 'bg-[#0071E3]/10 text-[#0071E3] font-medium'
                      : 'text-[#6E6E73] hover:bg-[#F5F5F7] hover:text-[#1D1D1F]'
                  }`}
                >
                  {item.name || '未命名分类'}
                </button>
              );
            })}
          </div>
        )}

        {error && (
          <div className="mx-5 mt-3 px-3 py-2 rounded-lg bg-[#FFF1F0] text-[12px] text-[#CF1322]">
            {error}
          </div>
        )}

        {/* 文件网格 */}
        <div className="flex-1 overflow-y-auto px-4 py-3">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-20 text-[13px] text-[#86868B]">
              <Loader2 className="w-4 h-4 animate-spin" />
              正在加载文件...
            </div>
          ) : files.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-20 text-[13px] text-[#86868B]">
              <ImageIcon className="w-8 h-8 text-[#C7C7CC]" />
              没有符合条件的文件
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-1.5">
              {files.map((file) => (
                <FileCard
                  key={file.id}
                  file={file}
                  selected={selected.includes(file.id)}
                  onToggleSelect={() => toggle(file.id)}
                  onOpen={() => {
                    onSelect([file]);
                    onClose();
                  }}
                  badge={
                    <span className="px-1.5 py-0.5 rounded-md bg-black/55 text-white text-[9px] leading-none">
                      {file.bizType === 'MATERIAL' ? '素材' : '文件'}
                    </span>
                  }
                />
              ))}
            </div>
          )}
        </div>

        {/* 底部 */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-[#E5E5EA] bg-[#FAFAFC]">
          <div className="flex items-center gap-3 text-[12px] text-[#6E6E73]">
            <span>共 {total} 个文件</span>
            <span className="text-[#0071E3]">已选 {selected.length}</span>
            {totalPages > 1 && (
              <span className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                  disabled={page <= 1}
                  className="p-1 rounded-md border border-[#D2D2D7] disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                {page}/{totalPages}
                <button
                  type="button"
                  onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
                  disabled={page >= totalPages}
                  className="p-1 rounded-md border border-[#D2D2D7] disabled:opacity-40"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-xl border border-[#D2D2D7] text-[13px] text-[#1D1D1F] hover:bg-white"
            >
              取消
            </button>
            <button
              type="button"
              onClick={confirmSelection}
              disabled={!selected.length}
              className="h-9 px-4 rounded-xl bg-[#0071E3] text-white text-[13px] font-medium hover:bg-[#0077ED] disabled:opacity-40"
            >
              确定
            </button>
          </div>
        </div>
      </div>

      <UploadDialog
        open={uploadOpen}
        onClose={() => {
          setUploadOpen(false);
          setPendingUploadFiles([]);
        }}
        onSubmit={handleUploadSubmit}
        initialFiles={pendingUploadFiles}
        requireCategory={uploadToMaterial}
        title={uploadToMaterial ? '上传素材' : '上传文件'}
      />
    </div>
  );
}

export default FilePicker;
