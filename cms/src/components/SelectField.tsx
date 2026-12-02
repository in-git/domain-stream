import type { ReactNode } from 'react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './ui/select.tsx';
import { cn } from '../lib/utils.ts';

/** Radix Select 不接受空字符串 key，用哨兵值代表「空值」选项 */
const EMPTY_VALUE = '__empty__';

export interface SelectFieldOption {
  value: string;
  label: string;
  isDisabled?: boolean;
}

export interface SelectFieldProps {
  /** 当前值，空字符串代表未选中 */
  value: string;
  onChange: (value: string) => void;
  options: SelectFieldOption[];
  placeholder?: string;
  /** 内置可见标签；无可见标签时请传 ariaLabel */
  label?: ReactNode;
  ariaLabel?: string;
  isDisabled?: boolean;
  className?: string;
}

/** 基于 shadcn/ui Select 封装的下拉选择，供 CMS 各表单/筛选项统一使用。 */
export function SelectField({
  value,
  onChange,
  options,
  placeholder,
  label,
  ariaLabel,
  isDisabled,
  className,
}: SelectFieldProps) {
  const toValue = (raw: string) => (raw === '' ? EMPTY_VALUE : raw);
  const selectedValue = toValue(value);

  return (
    <div className={cn('w-full', className)}>
      {label !== undefined && label !== null && (
        <span className="mb-1.5 block text-[12px] font-medium text-[#3A3A3C]">{label}</span>
      )}
      <Select
        value={selectedValue}
        onValueChange={(next) => onChange(next === EMPTY_VALUE ? '' : next)}
        disabled={isDisabled}
      >
        <SelectTrigger aria-label={ariaLabel} className="w-full">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem
              key={option.value || EMPTY_VALUE}
              value={toValue(option.value)}
              disabled={option.isDisabled}
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export default SelectField;
