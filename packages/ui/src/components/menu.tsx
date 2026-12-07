import * as React from 'react';
import * as Dropdown from '@radix-ui/react-dropdown-menu';
import { cn } from '../cn';

export const Menu = Dropdown.Root;
export const MenuTrigger = Dropdown.Trigger;

export function MenuContent({ className, align = 'end', ...props }: Dropdown.DropdownMenuContentProps) {
  return (
    <Dropdown.Portal>
      <Dropdown.Content
        align={align}
        sideOffset={6}
        className={cn(
          'z-50 min-w-48 rounded-md border border-border bg-surface p-1 text-sm shadow-md',
          className,
        )}
        {...props}
      />
    </Dropdown.Portal>
  );
}

export function MenuItem({ className, ...props }: Dropdown.DropdownMenuItemProps) {
  return (
    <Dropdown.Item
      className={cn(
        'flex cursor-pointer select-none items-center gap-2 rounded-sm px-2 py-1.5 text-fg outline-none data-[highlighted]:bg-surface-2 [&_svg]:size-4 [&_svg]:text-fg-muted',
        className,
      )}
      {...props}
    />
  );
}

export function MenuLabel({ className, ...props }: Dropdown.DropdownMenuLabelProps) {
  return <Dropdown.Label className={cn('px-2 py-1.5 text-xs text-fg-muted', className)} {...props} />;
}

export function MenuSeparator() {
  return <Dropdown.Separator className="my-1 h-px bg-border" />;
}

export const MenuRadioGroup = Dropdown.RadioGroup;
export function MenuRadioItem({ className, children, ...props }: Dropdown.DropdownMenuRadioItemProps) {
  return (
    <Dropdown.RadioItem
      className={cn(
        'flex cursor-pointer select-none items-center gap-2 rounded-sm px-2 py-1.5 text-fg outline-none data-[highlighted]:bg-surface-2',
        className,
      )}
      {...props}
    >
      <span className="flex size-4 items-center justify-center">
        <Dropdown.ItemIndicator>
          <span className="size-1.5 rounded-full bg-accent" />
        </Dropdown.ItemIndicator>
      </span>
      {children}
    </Dropdown.RadioItem>
  );
}
