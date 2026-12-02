/**
 * 通用列表分页条
 * ------------------------------------------------------------------
 * 素材资源库、素材中心、文件中心共用：显示总数/页码，上一页/下一页。
 * 组件只负责展示与页码回调，数据请求仍由各页面自己的 load 处理。
 */
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface ListPaginationProps {
  total: number;
  page: number;
  pageSize: number;
  /** 总数单位，如「个资源」「个素材」「条」 */
  unit?: string;
  /** 附加说明，如「已选 3 个」 */
  extra?: string;
  className?: string;
  onPageChange: (page: number) => void;
}

export default function ListPagination({
  total,
  page,
  pageSize,
  unit = '',
  extra,
  className = '',
  onPageChange,
}: ListPaginationProps) {
  if (total <= 0) return null;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(Math.max(page, 1), totalPages);

  return (
    <div className={`flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#86868B] ${className}`}>
      <span>
        共 {total} {unit}{extra ? ` · ${extra}` : ''} · 第 {currentPage}/{totalPages} 页
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          className="h-8 w-8 rounded-lg border border-[#E5E5EA] flex items-center justify-center text-[#3A3A3C] hover:bg-[#F5F5F7] disabled:opacity-40 transition-colors"
          aria-label="上一页"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="px-2 tabular-nums text-[#3A3A3C]">{currentPage}</span>
        <button
          type="button"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          className="h-8 w-8 rounded-lg border border-[#E5E5EA] flex items-center justify-center text-[#3A3A3C] hover:bg-[#F5F5F7] disabled:opacity-40 transition-colors"
          aria-label="下一页"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
