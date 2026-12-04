// An inline style whose transition is chosen while dragging: off under the finger, on when released.
export function Chip({ dragging, offset }: { dragging: boolean; offset: number }) {
  return (
    <div
      style={{
        transform: `translateY(${offset}px)`,
        transition: dragging ? "none" : "transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 180ms",
      }}
    />
  );
}
