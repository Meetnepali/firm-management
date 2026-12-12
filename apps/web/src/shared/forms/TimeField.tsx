import { Timer } from "lucide-react";
import { use, useState } from "react";
import { parseTime } from "../lib/dates";
import { FieldContext, fieldBox } from "./control";

/** Boxed 24-hour hh:mm text entry ("" for no time). Commits on Enter and on blur; text that is not a time is dropped. */
export function TimeField({ value, onChange, ...rest }: { value: string; onChange: (time: string) => void; "aria-label"?: string }) {
  const [text, setText] = useState<string | null>(null);
  const field = use(FieldContext);
  const commit = () => {
    if (text === null) return;
    const time = text.trim() === "" ? "" : parseTime(text);
    if (time !== null) onChange(time);
    setText(null);
  };
  return (
    <span className={fieldBox}>
      <input
        id={field.id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="hh:mm"
        className="min-w-0 flex-1 bg-transparent text-[13px]/[normal] text-text outline-none placeholder:text-muted"
        value={text ?? value}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
        }}
        {...rest}
      />
      <Timer aria-hidden className="size-[15px] shrink-0 text-text" />
    </span>
  );
}
