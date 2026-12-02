import * as React from 'react';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import { cn } from '@/src/lib/utils.ts';

export const Switch = React.forwardRef<
  React.ComponentRef<typeof SwitchPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>
>(({ className, children, ...props }, ref) => (
  <SwitchPrimitive.Root
    ref={ref}
    className={cn(
      'group inline-flex items-center gap-2.5 outline-none disabled:cursor-not-allowed disabled:opacity-50',
      className
    )}
    {...props}
  >
    <span className="relative h-5 w-9 shrink-0 rounded-full bg-[#D2D2D7] transition-colors group-data-[state=checked]:bg-[#0071E3]">
      <SwitchPrimitive.Thumb className="absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-150 group-data-[state=checked]:translate-x-4" />
    </span>
    {children}
  </SwitchPrimitive.Root>
));
Switch.displayName = 'Switch';
