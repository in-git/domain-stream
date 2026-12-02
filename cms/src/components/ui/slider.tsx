import * as React from 'react';
import * as SliderPrimitive from '@radix-ui/react-slider';
import { cn } from '@/src/lib/utils.ts';

export const Slider = React.forwardRef<
  React.ComponentRef<typeof SliderPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root>
>(({ className, ...props }, ref) => (
  <SliderPrimitive.Root
    ref={ref}
    className={cn('relative flex w-full touch-none select-none items-center', className)}
    {...props}
  />
));
Slider.displayName = 'Slider';

export const SliderTrack = React.forwardRef<
  React.ComponentRef<typeof SliderPrimitive.Track>,
  React.ComponentPropsWithoutRef<typeof SliderPrimitive.Track>
>(({ className, ...props }, ref) => (
  <SliderPrimitive.Track
    ref={ref}
    className={cn('relative h-1.5 w-full grow overflow-hidden rounded-full bg-[#E5E5EA]', className)}
    {...props}
  />
));
SliderTrack.displayName = 'SliderTrack';

export const SliderRange = React.forwardRef<
  React.ComponentRef<typeof SliderPrimitive.Range>,
  React.ComponentPropsWithoutRef<typeof SliderPrimitive.Range>
>(({ className, ...props }, ref) => (
  <SliderPrimitive.Range ref={ref} className={cn('absolute h-full bg-[#0071E3]', className)} {...props} />
));
SliderRange.displayName = 'SliderRange';

export const SliderThumb = React.forwardRef<
  React.ComponentRef<typeof SliderPrimitive.Thumb>,
  React.ComponentPropsWithoutRef<typeof SliderPrimitive.Thumb>
>(({ className, ...props }, ref) => (
  <SliderPrimitive.Thumb
    ref={ref}
    className={cn(
      'block h-3.5 w-3.5 rounded-full border border-[#0071E3] bg-white shadow-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#0071E3]/30 disabled:pointer-events-none disabled:opacity-50',
      className
    )}
    {...props}
  />
));
SliderThumb.displayName = 'SliderThumb';
