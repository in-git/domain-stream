/**
 * 双端范围滑动条
 * ------------------------------------------------------------------
 * 基于 shadcn/ui Slider（Radix）实现：两个 Thumb 分别选择最小值与最大值；
 * 两端重合时表示「等于该值」。用于采集图片宽高约束，也可复用。
 */
import { Slider, SliderRange, SliderThumb, SliderTrack } from './ui/slider.tsx';

export interface DualRangeSliderFieldProps {
  label: string;
  value: [number, number];
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  onChange: (value: [number, number]) => void;
}

export default function DualRangeSliderField({
  label,
  value,
  min,
  max,
  step = 1,
  disabled = false,
  onChange,
}: DualRangeSliderFieldProps) {
  const [lower, upper] = value;
  const display = lower === upper ? `${lower}px` : `${lower}–${upper}px`;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-medium text-[#3A3A3C]">{label}</span>
        <span className="text-[12px] tabular-nums text-[#0071E3]">{display}</span>
      </div>
      <Slider
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onValueChange={(next) => onChange([next[0], next[1] ?? next[0]])}
        className="py-1"
      >
        <SliderTrack>
          <SliderRange />
        </SliderTrack>
        <SliderThumb aria-label={`${label}最小值`} />
        <SliderThumb aria-label={`${label}最大值`} />
      </Slider>
      <div className="flex items-center justify-between text-[10px] text-[#AEAEB2]">
        <span>{min}px</span>
        <span>{max}px</span>
      </div>
    </div>
  );
}
