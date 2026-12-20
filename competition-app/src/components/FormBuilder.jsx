import React, { useState } from 'react';
import { Plus, Trash2, ChevronUp, ChevronDown, Settings, GripVertical } from 'lucide-react';

export default function FormBuilder({ fields, onChange }) {
  const [newLabel, setNewLabel] = useState('');
  const [newType, setNewType] = useState('text');
  const [newRequired, setNewRequired] = useState(true);
  const [newOptions, setNewOptions] = useState('');

  const addField = () => {
    if (!newLabel.trim()) return;
    const newField = {
      id: 'field_' + Math.random().toString(36).substr(2, 9),
      label: newLabel,
      type: newType,
      required: newRequired,
      options: newType === 'select' ? newOptions.split(',').map(o => o.trim()).filter(Boolean) : []
    };
    onChange([...fields, newField]);
    setNewLabel('');
    setNewOptions('');
  };

  const removeField = (id) => {
    onChange(fields.filter(f => f.id !== id));
  };

  const moveField = (index, direction) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= fields.length) return;
    const updated = [...fields];
    const temp = updated[index];
    updated[index] = updated[nextIndex];
    updated[nextIndex] = temp;
    onChange(updated);
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[12px] p-5 space-y-4">
        <h4 className="text-[14px] font-medium text-[#0F1C1A] dark:text-[#EDEDED] flex items-center gap-2">
          <Settings className="w-4 h-4 text-[#0F766E] dark:text-[#2DD4BF]" strokeWidth={1.5} />
          Add custom form field
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 items-end">
          <div className="space-y-1.5">
            <label className="text-[13px] font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">Field label</label>
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="GitHub repository link"
              className="w-full h-10 bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[8px] px-3 text-[14px] outline-none focus:border-[#0F766E] dark:focus:border-[#2DD4BF] text-[#0F1C1A] dark:text-[#EDEDED]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[13px] font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">Input type</label>
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value)}
              className="w-full h-10 bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[8px] px-3 text-[14px] outline-none focus:border-[#0F766E] dark:focus:border-[#2DD4BF] text-[#0F1C1A] dark:text-[#EDEDED]"
            >
              <option value="text">Text input</option>
              <option value="textarea">Textarea (paragraph)</option>
              <option value="url">URL link</option>
              <option value="file">PDF file upload</option>
              <option value="select">Dropdown choice</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-[13px] font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">Required</label>
            <div className="flex items-center h-10">
              <button
                type="button"
                role="switch"
                aria-checked={newRequired}
                onClick={() => setNewRequired((value) => !value)}
                className="inline-flex items-center gap-2"
              >
                <span className={`relative w-10 h-6 rounded-full transition-colors ${newRequired ? 'bg-[#0F766E]' : 'bg-[#D5E0DD] dark:bg-[#243833]'}`}>
                  <span className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${newRequired ? 'translate-x-4' : ''}`} />
                </span>
                <span className="text-[14px] text-[#4A5C58] dark:text-[#A1A1A6]">Mandatory field</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={addField}
            className="h-10 bg-[#0F766E] hover:bg-[#0D5F59] dark:bg-[#EDEDED] dark:hover:bg-[#D4D4D8] text-[#FFFFFF] dark:text-[#0B1614] font-medium px-4 rounded-[8px] text-[14px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={1.5} /> Add field
          </button>
        </div>

        {newType === 'select' && (
          <div className="space-y-1.5">
            <label className="text-[13px] font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">Dropdown choices (comma-separated)</label>
            <input
              type="text"
              value={newOptions}
              onChange={(e) => setNewOptions(e.target.value)}
              placeholder="Undergraduate, Master's, PhD, Other"
              className="w-full h-10 bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[8px] px-3 text-[14px] outline-none focus:border-[#0F766E] dark:focus:border-[#2DD4BF] text-[#0F1C1A] dark:text-[#EDEDED]"
            />
          </div>
        )}
      </div>

      {/* Fields List */}
      <div className="space-y-3">
        <h4 className="text-[13px] font-medium text-[#4A5C58] dark:text-[#A1A1A6]">Form fields preview</h4>
        {fields.length === 0 ? (
          <p className="text-[14px] text-[#6B7C77] dark:text-[#85858B]">No custom fields added yet. Only name and email will be collected.</p>
        ) : (
          <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
            {fields.map((field, idx) => (
              <div key={field.id} className="flex items-center gap-3 bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[8px] p-3 hover:border-[#0F1C1A]/20 dark:hover:border-[#EDEDED]/20 transition-colors">
                <GripVertical className="w-4 h-4 text-[#6B7C77] dark:text-[#85858B] shrink-0" strokeWidth={1.5} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-medium text-[#0F1C1A] dark:text-[#EDEDED] truncate">{field.label}</span>
                    {field.required && (
                      <span className="font-mono text-[11px] bg-[#DC2626]/10 dark:bg-[#E5484D]/15 text-[#DC2626] dark:text-[#E5484D] px-1.5 py-0.5 rounded-[4px]">Required</span>
                    )}
                  </div>
                  <span className="font-mono text-[12px] text-[#6B7C77] dark:text-[#85858B] capitalize">{field.type} field</span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveField(idx, -1)}
                    className="p-1.5 hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27] rounded-[6px] disabled:opacity-40 text-[#6B7C77] dark:text-[#85858B] cursor-pointer"
                    aria-label="Move up"
                  >
                    <ChevronUp className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === fields.length - 1}
                    onClick={() => moveField(idx, 1)}
                    className="p-1.5 hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27] rounded-[6px] disabled:opacity-40 text-[#6B7C77] dark:text-[#85858B] cursor-pointer"
                    aria-label="Move down"
                  >
                    <ChevronDown className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeField(field.id)}
                    className="p-1.5 hover:bg-[#DC2626]/10 dark:hover:bg-[#E5484D]/15 text-[#DC2626] dark:text-[#E5484D] rounded-[6px] transition-colors cursor-pointer"
                    aria-label="Remove field"
                  >
                    <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
