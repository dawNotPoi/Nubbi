/** @returns 与桌面目录共用列宽的加载占位。 */
export function NoteLibrarySkeleton() {
  return (
    <div role="status" aria-label="正在加载笔记">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} aria-hidden="true" className="note-library__grid note-library__row motion-safe:animate-pulse">
          <div className="note-library__select mx-auto size-3 rounded-compact bg-skeleton" />
          <div className="note-library__name h-3 w-3/5 rounded-compact bg-skeleton" />
          <div className="note-library__metadata">
            <div className="note-library__time h-3 w-12 rounded-compact bg-skeleton" />
            <div className="note-library__status h-4 w-12 rounded-compact bg-skeleton" />
          </div>
          <div className="note-library__actions" />
        </div>
      ))}
    </div>
  );
}
