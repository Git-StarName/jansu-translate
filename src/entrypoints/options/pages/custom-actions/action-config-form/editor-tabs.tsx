/**
 * The custom action editor has one panel. Kept as a wrapper so callers do not
 * need to know that.
 */
export function ActionEditorTabs({ config }: { config: React.ReactNode }) {
  return <div className="gap-4">{config}</div>
}
