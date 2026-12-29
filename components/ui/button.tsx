import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition duration-200 disabled:opacity-50 disabled:pointer-events-none active:scale-[.98] [&_svg]:size-[18px]",
  {
    variants: {
      variant: {
        default:
          "btn-shine bg-[linear-gradient(180deg,#6c1d0e_0%,#581609_100%)] text-cream hover:bg-[linear-gradient(180deg,#a04c2b_0%,#8c4022_100%)] shadow-[0_4px_12px_-4px_rgba(88,22,9,0.5)]",
        outline:
          "border border-clay/35 text-ink bg-cream hover:bg-paper hover:border-clay/65 shadow-[0_2px_6px_-2px_rgba(60,21,12,0.08)]",
        ghost: "hover:bg-sand/50 text-wine",
        light:
          "btn-shine bg-cream text-wine hover:bg-[#fffdf9] shadow-[0_4px_14px_-4px_rgba(60,21,12,0.22)]",
      },
      size: {
        default: "h-11 px-5",
        lg: "h-[54px] px-7 text-base gap-3",
        sm: "h-9 px-3 text-[13px] rounded-lg",
        icon: "size-10",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);
export function Button({
  className,
  asChild,
  variant,
  size,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}
export { buttonVariants };
