import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition duration-200 disabled:opacity-50 disabled:pointer-events-none active:scale-[.98] [&_svg]:size-[18px]",
  {
    variants: {
      variant: {
        default: "bg-wine text-cream hover:bg-clay shadow-sm",
        outline: "border border-clay/40 text-ink bg-cream hover:bg-paper",
        ghost: "hover:bg-sand/40 text-wine",
        light: "bg-cream text-wine hover:bg-paper",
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
