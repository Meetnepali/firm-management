import { useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { fieldBox } from "@/shared/forms";
import { cn, Kbd } from "@/shared/ui";
import { searchItems, type SearchItem } from "./actions";

/** "Search anything… F12": jumps to a quick action or any sidebar destination. */
export function GlobalSearch() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const id = useId();

  const results = useMemo(() => searchItems(query), [query]);
  const current = results[Math.min(active, results.length - 1)];

  const go = (item: SearchItem) => {
    setOpen(false);
    setQuery("");
    void navigate({ to: item.to });
  };

  const move = (to: number) => {
    if (results.length === 0) return;
    const next = (to + results.length) % results.length;
    setActive(next);
    listRef.current?.children[next]?.scrollIntoView({ block: "nearest" });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (open) move(active + 1);
      else setOpen(true);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (open) move(active - 1);
    } else if (e.key === "Enter") {
      if (open && current) {
        e.preventDefault();
        go(current);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      if (open && query) setQuery("");
      else if (open) setOpen(false);
      else inputRef.current?.blur();
      setActive(0);
    }
  };

  return (
    <div
      className="relative w-[260px] shrink"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <label className={fieldBox}>
        <Search className="size-4 shrink-0 text-muted" aria-hidden />
        <input
          ref={inputRef}
          data-global-search
          type="text"
          role="combobox"
          aria-label="Search anything"
          aria-keyshortcuts="F12"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && current ? `${id}-opt-${results.indexOf(current)}` : undefined}
          autoComplete="off"
          spellCheck={false}
          placeholder="Search anything…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onKeyDown={onKeyDown}
          className="min-w-0 flex-1 bg-transparent text-[13px]/[normal] text-text outline-none placeholder:text-muted"
        />
        <kbd className="shrink-0 rounded bg-bg px-1.5 py-0.5 font-sans text-[11px]/[normal] text-muted">F12</kbd>
      </label>

      {open && (
        <div className="absolute top-full right-0 z-20 mt-1.5 w-[340px] rounded-lg bg-surface shadow-lg outline outline-1 -outline-offset-1 outline-border">
          <ul ref={listRef} id={`${id}-list`} role="listbox" aria-label="Search results" className="max-h-80 overflow-auto py-1.5">
            {results.map((item, i) => (
              <li
                key={item.to}
                id={`${id}-opt-${i}`}
                role="option"
                aria-selected={item === current}
                // Keep focus in the input; navigate on click.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => go(item)}
                onMouseMove={() => setActive(i)}
                className={cn("flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2 text-[13px]/[normal] text-text", item === current && "bg-primary-soft")}
              >
                <span className="truncate">{item.label}</span>
                {item.shortcut ? <Kbd>{item.shortcut}</Kbd> : item.group ? <span className="shrink-0 text-[12px]/[normal] text-muted">{item.group}</span> : null}
              </li>
            ))}
          </ul>
          {results.length === 0 && (
            <p role="status" className="px-3.5 pt-1 pb-3 text-[13px]/[normal] text-muted">
              No screens match “{query.trim()}”. Search covers entry screens, reports, analytics, masters and settings.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
