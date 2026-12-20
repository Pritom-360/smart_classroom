import { useState } from 'react';
import { ChevronDown, ChevronUp, GripVertical } from 'lucide-react';

export default function SortableList({ items, getId, renderItem, onReorder }) {
  const [dragId, setDragId] = useState('');
  const [overId, setOverId] = useState('');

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
        const dragging = dragId === id;
        const over = overId === id && dragId && dragId !== id;
        return (
          <div
            key={id}
            onDragOver={(event) => {
              event.preventDefault();
              setOverId(id);
            }}
            onDrop={() => {
              const from = items.findIndex((row) => getId(row) === dragId);
              move(from, index);
              setDragId('');
              setOverId('');
            }}
            className={`flex items-center gap-2 rounded-xl transition ${dragging ? 'opacity-50' : ''} ${over ? 'ring-2 ring-[#0F766E]/40' : ''}`}
          >
            <div className="flex items-center gap-0.5 shrink-0 rounded-lg border border-[#0F1C1A]/8 dark:border-white/10 bg-[#F3F7F6] dark:bg-[#0B1614] p-0.5">
              <button type="button" className="h-8 w-8 rounded-md flex items-center justify-center hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27] disabled:opacity-30" aria-label="Move up" disabled={index === 0} onClick={() => move(index, index - 1)}>
                <ChevronUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                draggable
                onDragStart={() => setDragId(id)}
                onDragEnd={() => { setDragId(''); setOverId(''); }}
                className="h-8 w-8 rounded-md flex items-center justify-center cursor-grab active:cursor-grabbing text-[#6B7C77] hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27]"
                aria-label="Drag to reorder"
                title="Drag to reorder"
              >
                <GripVertical className="w-4 h-4" />
              </button>
              <button type="button" className="h-8 w-8 rounded-md flex items-center justify-center hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27] disabled:opacity-30" aria-label="Move down" disabled={index === items.length - 1} onClick={() => move(index, index + 1)}>
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-w-0">{renderItem(item, index)}</div>
          </div>
        );
      })}
    </div>
  );
}
