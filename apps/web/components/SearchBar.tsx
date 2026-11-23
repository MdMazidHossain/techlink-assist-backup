'use client';
import { useEffect, useRef, useState } from 'react';

export default function SearchBar({
  onSearch,
  placeholder = 'Search...',
  delay = 300,
}: {
  onSearch: (value: string) => void;
  placeholder?: string;
  delay?: number;
}) {
  const [value, setValue] = useState('');
  const first = useRef(true);
  const cb = useRef(onSearch);
  cb.current = onSearch;

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => cb.current(value.trim()), delay);
    return () => clearTimeout(t);
  }, [value, delay]);

  const clear = () => {
    setValue('');
    cb.current('');
  };

  return (
    <div className="relative flex-1 min-w-[220px]">
      <input
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        className="w-full pl-4 pr-10 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
      />
      {value && (
        <button
          type="button"
          onClick={clear}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center rounded-full text-slate-400 hover:text-white hover:bg-slate-700"
        >
          ✕
        </button>
      )}
    </div>
  );
}