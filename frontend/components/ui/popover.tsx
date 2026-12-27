"use client"

import * as React from "react"
import * as PopoverPrimitive from "@radix-ui/react-popover"

import { cn } from "@/lib/utils"

const Popover = PopoverPrimitive.Root

const PopoverTrigger = PopoverPrimitive.Trigger

const PopoverAnchor = PopoverPrimitive.Anchor

const PopoverContent = React.forwardRef<
  React.ElementRef<typeof PopoverPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof PopoverPrimitive.Content>
>(({ className, align = "center", sideOffset = 6, onEscapeKeyDown, onClick, ...props }, ref) => (
  <PopoverPrimitive.Portal>
    <PopoverPrimitive.Content
      ref={ref}
      align={align}
      sideOffset={sideOffset}
      collisionPadding={12}
      // Escape closes this popover only, not the form or sheet it was opened from.
      onEscapeKeyDown={(event) => { event.stopPropagation(); onEscapeKeyDown?.(event); }}
      // Inside a dialog the page's scroll lock would otherwise stop the list from scrolling.
      data-lenis-prevent
      onWheel={(event) => event.stopPropagation()}
      onTouchMove={(event) => event.stopPropagation()}
      // React events cross the portal; keep clicks away from clickable rows and backdrops.
      onClick={(event) => { event.stopPropagation(); onClick?.(event); }}
      className={cn(
        "z-[200] w-72 rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-[0_20px_50px_rgba(3,40,74,.18)] outline-none data-[state=open]:animate-[miv-pop_.16s_ease-out] origin-[--radix-popover-content-transform-origin]",
        className
      )}
      {...props}
    />
  </PopoverPrimitive.Portal>
))
PopoverContent.displayName = PopoverPrimitive.Content.displayName

export { Popover, PopoverTrigger, PopoverContent, PopoverAnchor }
