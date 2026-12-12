import { useState, type FormEvent } from "react";
import { useHotkeys } from "@/shared/shortcuts/useHotkeys";
import { Button, Card, cn } from "@/shared/ui";
import { useAppearance, type AppearancePreference, type Density, type FontSize, type Theme } from "../appearanceStore";
import { DetailShell } from "../components/DetailShell";
import type { SetupItem } from "../data";

const THEMES: Array<{ id: Theme; label: string }> = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "system", label: "Match system" },
];
const DENSITIES: Array<{ id: Density; label: string; hint: string }> = [
  { id: "comfortable", label: "Comfortable", hint: "More space between rows" },
  { id: "compact", label: "Compact", hint: "More rows on screen" },
];
const FONT_SIZES: Array<{ id: FontSize; label: string }> = [
  { id: "small", label: "Small" },
  { id: "default", label: "Default" },
  { id: "large", label: "Large" },
];

function Choice<T extends string>({ legend, name, options, value, onChange }: { legend: string; name: string; options: Array<{ id: T; label: string; hint?: string }>; value: T; onChange: (v: T) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-[13px]/[normal] font-medium text-text">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.id}
            className={cn(
              "flex min-w-[140px] cursor-pointer flex-col gap-0.5 rounded-lg px-3 py-2 outline outline-1 -outline-offset-1 has-focus-visible:ring-2 has-focus-visible:ring-primary/40",
              value === o.id ? "bg-primary-soft outline-primary" : "bg-surface outline-border hover:bg-bg",
            )}
          >
            <span className={cn("flex items-center gap-2 text-[13px]/[normal] font-medium", value === o.id ? "text-primary" : "text-text")}>
              <input type="radio" name={name} value={o.id} checked={value === o.id} onChange={() => onChange(o.id)} className="accent-primary" />
              {o.label}
            </span>
            {o.hint && <span className="pl-[21px] text-[12px]/[normal] text-muted">{o.hint}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Appearance: theme, density and font size preference. Saved to a store; it does not restyle the app in this preview. */
export function Appearance({ item }: { item: SetupItem }) {
  const saved = useAppearance();
  const [draft, setDraft] = useState<AppearancePreference>({ theme: saved.theme, density: saved.density, fontSize: saved.fontSize });
  const dirty = draft.theme !== saved.theme || draft.density !== saved.density || draft.fontSize !== saved.fontSize;

  const save = () => saved.save(draft);
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    save();
  };
  useHotkeys({ F2: save });

  return (
    <DetailShell title={item.title} description={item.description}>
      <Card className="w-full max-w-[640px]">
        <form onSubmit={onSubmit} className="flex flex-col gap-5 p-5">
          <Choice legend="Theme" name="theme" options={THEMES} value={draft.theme} onChange={(theme) => setDraft((d) => ({ ...d, theme }))} />
          <Choice legend="Layout density" name="density" options={DENSITIES} value={draft.density} onChange={(density) => setDraft((d) => ({ ...d, density }))} />
          <Choice legend="Font size" name="fontSize" options={FONT_SIZES} value={draft.fontSize} onChange={(fontSize) => setDraft((d) => ({ ...d, fontSize }))} />
          <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
            <Button type="submit" variant="primary" kbd="F2">
              Save preference
            </Button>
            <p role="status" className="text-[12px]/[normal] text-muted">
              {dirty ? "Unsaved changes" : saved.savedAt ? "Preference saved; applying themes is not available in this preview" : "Applying themes is not available in this preview; the preference is only stored"}
            </p>
          </div>
        </form>
      </Card>
    </DetailShell>
  );
}
