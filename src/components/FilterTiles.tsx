"use client";

export type FilterTile<Key extends string> = {
  key: Key;
  label: string;
  count: number;
  /** Text colour for the number. */
  color?: string;
};

/** Counts that double as filters. The same control sits at the top of every list page. */
export function FilterTiles<Key extends string>({
  label,
  tiles,
  active,
  onSelect,
  className = "",
}: {
  label: string;
  tiles: Array<FilterTile<Key>>;
  active: Key | null;
  onSelect: (key: Key) => void;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      style={{ gridTemplateColumns: `repeat(${tiles.length}, minmax(0, 1fr))` }}
      className={`grid gap-2 sm:gap-3 ${className}`}
    >
      {tiles.map((tile) => (
        <button
          key={tile.key}
          type="button"
          aria-pressed={active === tile.key}
          onClick={() => onSelect(tile.key)}
          className={`hotel-card flex min-w-0 flex-col justify-start px-1 py-2.5 text-center sm:py-4 ${
            active === tile.key ? "border-gold ring-2 ring-gold" : ""
          }`}
        >
          <span
            className={`block text-2xl font-bold leading-none sm:text-3xl ${tile.color ?? "text-navy"}`}
          >
            {tile.count}
          </span>
          <span className="mt-1.5 block text-xs font-semibold text-navy sm:text-sm">
            {tile.label}
          </span>
        </button>
      ))}
    </div>
  );
}
