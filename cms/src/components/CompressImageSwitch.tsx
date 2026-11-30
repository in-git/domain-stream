/**
 * 上传前压缩图片开关
 * ------------------------------------------------------------------
 * 默认勾选：图片转 WebP 后再上传；关闭时保持原图，不做前端压缩。
 * 由 UploadDialog 统一渲染，文件选择器与素材中心共用同一份逻辑。
 */
interface CompressImageSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

export function CompressImageSwitch({
  checked,
  onChange,
  disabled = false,
}: CompressImageSwitchProps) {
  return (
    <label
      className={`flex items-start gap-2 rounded-xl border px-3 py-2 transition-colors ${
        checked
          ? 'border-[#0071E3]/30 bg-[#F2F8FF]'
          : 'border-[#E5E5EA] bg-white hover:border-[#0071E3]/40'
      } ${disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
    >
      <input
        type="checkbox"
        className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#0071E3]"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="min-w-0 flex-1">
        <span className="block text-[12px] font-medium text-[#1D1D1F]">上传前压缩图片</span>
        <span className="mt-0.5 block text-[11px] text-[#86868B]">
          转为 WebP 减小体积；关闭则保持原图上传
        </span>
      </span>
    </label>
  );
}

export default CompressImageSwitch;
