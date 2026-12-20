import React, { useState } from 'react';

export default function SortableList({ items, getId, renderItem, onReorder }) {
  const [dragId, setDragId] = useState('');

  const move = (from, to) => {
    if (to < 0 || to >= items.length || from === to) return;
    const next = [...items];
    const [row] = next.splice(from, 1);
    next.splice(to, 0, row);
    onReorder(next);
  };

  return (
    <div className="space-y-2">
      {items.map((item, index) => {
        const id = getId(item);
        return (
          <div
            key={id}
            draggable
            onDragStart={() => setDragId(id)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={() => {
              const from = items.findIndex((row) => getId(row) === dragId);
              move(from, index);
              setDragId('');
            }}
            className="flex items-stretch gap-2"
          >
            <div className="flex flex-col justify-center gap-1">
              <button type="button" className="h-7 w-7 rounded border text-xs" aria-label="Move up" onClick={() => move(index, index - 1)}>↑</button>
              <span className="text-center text-[#6B7C77] cursor-grab" title="Drag to reorder">⋮⋮</span>
              <button type="button" className="h-7 w-7 rounded border text-xs" aria-label="Move down" onClick={() => move(index, index + 1)}>↓</button>
            </div>
            <div className="flex-1 min-w-0">{renderItem(item, index)}</div>
          </div>
        );
      })}
    </div>
  );
}
