import { Link } from "@tanstack/react-router";
import { createContext, use, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { cn } from "./cn";

/** What the button that opens a menu must be given: spread it on a `<Button>`. */
export interface MenuTriggerProps {
  ref: RefObject<HTMLButtonElement | null>;
  "aria-haspopup": "menu";
  "aria-expanded": boolean;
  "aria-controls": string | undefined;
  onClick: () => void;
  onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => void;
}

interface MenuContextValue {
  close: () => void;
  itemClassName: string;
}

const MenuContext = createContext<MenuContextValue | null>(null);

interface MenuProps {
  /** Accessible name of the list of choices. */
  label: string;
  trigger: (props: MenuTriggerProps) => ReactNode;
  /** `<MenuItem>`s. */
  children: ReactNode;
  /** Class of the wrapper around the button and the popup. */
  className?: string;
  /** Width, offset, inner padding and shadow of the popup. */
  popupClassName?: string;
  /** Side padding of the items. */
  itemClassName?: string;
}

/**
 * A button that drops a short list of actions or links below it.
 * Click or ArrowDown opens it with the first item focused; Up / Down / Home / End move, Enter picks,
 * Escape closes and returns to the button, Tab or a click elsewhere closes it.
 */
export function Menu({ label, trigger, children, className, popupClassName = "mt-1.5 w-56 py-1.5 shadow-lg", itemClassName = "px-3.5" }: MenuProps) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const id = useId();

  const items = (): HTMLElement[] => Array.from(popup.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);

  useEffect(() => {
    if (!open) return;
    items()[0]?.focus();
    const onPointerDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const close = () => {
    setOpen(false);
    button.current?.focus();
  };

  const onPopupKeyDown = (e: KeyboardEvent) => {
    const all = items();
    const at = all.indexOf(document.activeElement as HTMLElement);
    const focusAt = (i: number) => all[(i + all.length) % all.length]?.focus();
    if (e.key === "ArrowDown") focusAt(at + 1);
    else if (e.key === "ArrowUp") focusAt(at - 1);
    else if (e.key === "Home") focusAt(0);
    else if (e.key === "End") focusAt(all.length - 1);
    else if (e.key === "Escape") close();
    else if (e.key === "Tab") {
      setOpen(false);
      return;
    } else return;
    // The key was the menu's: keep it from scrolling the page or reaching the page's shortcuts.
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div ref={wrap} className={cn("relative", className)}>
      {trigger({
        ref: button,
        "aria-haspopup": "menu",
        "aria-expanded": open,
        "aria-controls": open ? id : undefined,
        onClick: () => setOpen((v) => !v),
        onKeyDown: (e) => {
          if (e.key === "ArrowDown" && !open) {
            e.preventDefault();
            setOpen(true);
          }
        },
      })}
      {open && (
        <div ref={popup} id={id} role="menu" aria-label={label} onKeyDown={onPopupKeyDown} className={cn("absolute top-full right-0 z-20 rounded-lg bg-surface outline outline-1 outline-border", popupClassName)}>
          <MenuContext value={{ close, itemClassName }}>{children}</MenuContext>
        </div>
      )}
    </div>
  );
}

interface MenuItemProps {
  /** Makes the item a link to this route. */
  to?: string;
  /** Called when the item is picked (for an item that is not a link). */
  onSelect?: () => void;
  children: ReactNode;
}

/** One choice in a `<Menu>`: a link when it has `to`, otherwise a button. */
export function MenuItem({ to, onSelect, children }: MenuItemProps) {
  const menu = use(MenuContext);
  if (!menu) throw new Error("<MenuItem> must be inside a <Menu>");
  const className = cn("flex w-full cursor-pointer items-center justify-between py-2 text-left text-[13px]/[normal] text-text hover:bg-bg focus:bg-primary-soft focus:outline-none", menu.itemClassName);
  if (to !== undefined) {
    return (
      <Link to={to} role="menuitem" tabIndex={-1} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      className={className}
      onClick={() => {
        menu.close();
        onSelect?.();
      }}
    >
      {children}
    </button>
  );
}
