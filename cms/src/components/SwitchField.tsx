import type { ReactNode } from 'react';
import { Switch } from './ui/switch.tsx';
import { cn } from '../lib/utils.ts';

export interface SwitchFieldProps {
  /** 是否开启 */
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** 开启时的文案，如「启用」 */
  onLabel?: ReactNode;
  /** 关闭时的文案，如「停用」 */
  offLabel?: ReactNode;
  /** 无可见文案时的无障碍标签 */
  ariaLabel?: string;
  isDisabled?: boolean;
  className?: string;
}

/** 基于 shadcn/ui Switch 封装的开关，右侧附带当前状态文字。 */
export function SwitchField({
  checked,
  onChange,
  onLabel = '启用',
  offLabel = '停用',
  ariaLabel,
  isDisabled,
  className,
}: SwitchFieldProps) {
  return (
    <Switch
      checked={checked}
      onCheckedChange={onChange}
      disabled={isDisabled}
      aria-label={ariaLabel}
      className={cn('flex items-center gap-2.5', className)}
    >
      <span className={`text-[12px] font-medium ${checked ? 'text-[#1D1D1F]' : 'text-[#86868B]'}`}>
        {checked ? onLabel : offLabel}
      </span>
    </Switch>
  );
}

export default SwitchField;
