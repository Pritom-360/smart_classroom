import React, { useState } from 'react';
import { Upload, Link as LinkIcon, FileText, CheckCircle, AlertTriangle } from 'lucide-react';

export default function FormRenderer({ fields, onSubmit, loading }) {
  const [formData, setFormData] = useState({});
  const [files, setFiles] = useState({});
  const [fileErrors, setFileErrors] = useState({});

  const handleInputChange = (fieldId, value) => {
    setFormData(prev => ({ ...prev, [fieldId]: value }));
  };

  const handleFileChange = (fieldId, file) => {
    if (!file) return;
    if (file.type !== 'application/pdf') {
      setFileErrors(prev => ({ ...prev, [fieldId]: 'Only PDF files are supported' }));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setFileErrors(prev => ({ ...prev, [fieldId]: 'Maximum file size is 10MB' }));
      return;
    }
    setFileErrors(prev => ({ ...prev, [fieldId]: null }));
    setFiles(prev => ({ ...prev, [fieldId]: file }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    let hasError = false;
    fields.forEach(f => {
      if (f.type === 'file' && f.required && !files[f.id]) {
        setFileErrors(prev => ({ ...prev, [f.id]: 'Upload the required PDF file' }));
        hasError = true;
      }
    });
    if (hasError) return;

    onSubmit(formData, files);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {fields.map(field => {
        const value = formData[field.id] || '';
        const error = fileErrors[field.id];

        return (
          <div key={field.id} className="space-y-1.5">
            <label className="text-[13px] font-medium text-[#4A5C58] dark:text-[#A1A1A6] flex items-center gap-1">
              <span>{field.label}</span>
              {field.required && <span className="text-[#DC2626] dark:text-[#E5484D]">*</span>}
            </label>

            {field.type === 'textarea' && (
              <textarea
                required={field.required}
                value={value}
                onChange={(e) => handleInputChange(field.id, e.target.value)}
                className="w-full bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[8px] px-3 py-2.5 text-[14px] outline-none focus:border-[#1E40AF] dark:focus:border-[#60A5FA] text-[#0F1C1A] dark:text-[#EDEDED] min-h-[96px]"
                placeholder={field.label}
              />
            )}

            {field.type === 'select' && (
              <select
                required={field.required}
                value={value}
                onChange={(e) => handleInputChange(field.id, e.target.value)}
                className="w-full h-10 bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[8px] px-3 text-[14px] outline-none focus:border-[#1E40AF] dark:focus:border-[#60A5FA] text-[#0F1C1A] dark:text-[#EDEDED]"
              >
                <option value="" disabled>Select option</option>
                {field.options?.map(opt => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            )}

            {field.type === 'file' && (
              <div className="space-y-2">
                <div className="flex items-center gap-3 flex-wrap">
                  <label className="inline-flex items-center gap-2 h-9 px-3.5 bg-[#1E40AF]/10 hover:bg-[#1E40AF]/15 dark:bg-[#60A5FA]/15 dark:hover:bg-[#60A5FA]/20 text-[#1E40AF] dark:text-[#60A5FA] font-medium rounded-[8px] border border-[#1E40AF]/20 dark:border-[#60A5FA]/25 cursor-pointer transition-colors text-[13px]">
                    <Upload className="w-4 h-4" strokeWidth={1.5} />
                    Choose PDF
                    <input
                      type="file"
                      accept=".pdf"
                      className="hidden"
                      onChange={(e) => handleFileChange(field.id, e.target.files[0])}
                    />
                  </label>
                  {files[field.id] && (
                    <span className="text-[13px] font-medium truncate max-w-[200px] flex items-center gap-1.5 text-[#16A34A] dark:text-[#4CC38A]">
                      <FileText className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                      {files[field.id].name}
                    </span>
                  )}
                </div>
                {error && (
                  <span className="text-[12px] text-[#DC2626] dark:text-[#E5484D] flex items-center gap-1 font-medium">
                    <AlertTriangle className="w-3.5 h-3.5" strokeWidth={1.5} />
                    {error}
                  </span>
                )}
              </div>
            )}

            {field.type === 'url' && (
              <div className="relative">
                <LinkIcon className="absolute left-3 top-3 w-4 h-4 text-[#6B7C77] dark:text-[#85858B]" strokeWidth={1.5} />
                <input
                  required={field.required}
                  type="url"
                  value={value}
                  onChange={(e) => handleInputChange(field.id, e.target.value)}
                  className="w-full h-10 bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[8px] pl-9 pr-3 text-[14px] outline-none focus:border-[#1E40AF] dark:focus:border-[#60A5FA] text-[#0F1C1A] dark:text-[#EDEDED]"
                  placeholder="https://"
                />
              </div>
            )}

            {field.type === 'text' && (
              <input
                required={field.required}
                type="text"
                value={value}
                onChange={(e) => handleInputChange(field.id, e.target.value)}
                className="w-full h-10 bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[8px] px-3 text-[14px] outline-none focus:border-[#1E40AF] dark:focus:border-[#60A5FA] text-[#0F1C1A] dark:text-[#EDEDED]"
                placeholder={field.label}
              />
            )}
          </div>
        );
      })}

      <button
        type="submit"
        disabled={loading}
        className="w-full h-11 bg-[#1E40AF] hover:bg-[#1E3A8A] dark:bg-[#EDEDED] dark:hover:bg-[#D4D4D8] text-[#FFFFFF] dark:text-[#0B1614] font-medium rounded-[8px] transition-colors flex justify-center items-center gap-2 text-[14px] disabled:opacity-60 cursor-pointer"
      >
        {loading ? (
          <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
        ) : (
          <>
            <CheckCircle className="w-4 h-4" strokeWidth={1.5} /> Submit entry
          </>
        )}
      </button>
    </form>
  );
}
