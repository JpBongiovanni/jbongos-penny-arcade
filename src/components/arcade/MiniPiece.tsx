import { PIECE_INDEX, SHAPES, colorOf, type PieceId } from "@/games/block-drop/pieces";
import { cn } from "@/lib/utils";

export function MiniPiece({
  type,
  dim,
  pastel,
  className,
}: {
  type: string | null;
  dim?: boolean;
  pastel?: boolean;
  className?: string;
}) {
  const cells = type && type in SHAPES ? SHAPES[type as PieceId][0]! : [];
  const occupied = new Set(cells.map(([x, y]) => `${x},${y}`));
  const fill =
    type && type in PIECE_INDEX
      ? colorOf(PIECE_INDEX[type as PieceId], pastel ? "right" : "down")
      : undefined;
  return (
    <div className={cn("grid grid-cols-4 grid-rows-4 gap-px", dim && "opacity-40", className)}>
      {Array.from({ length: 16 }, (_, i) => {
        const x = i % 4;
        const y = Math.floor(i / 4);
        const on = occupied.has(`${x},${y}`);
        return (
          <span
            key={i}
            className="size-3 rounded-xs sm:size-3.5"
            style={on && fill ? { backgroundColor: fill } : undefined}
          />
        );
      })}
    </div>
  );
}