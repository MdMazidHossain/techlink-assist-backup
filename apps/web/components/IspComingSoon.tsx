'use client';

export default function IspComingSoon({ title, text }: { title: string; text: string }) {
  return (
    <div className="p-4 md:p-8">
      <h2 className="text-2xl md:text-3xl font-bold mb-6">{title}</h2>
      <div className="max-w-xl bg-slate-800 border border-slate-700 rounded-2xl p-8 text-center text-white">
        <div className="text-5xl mb-3">{'\u{1F6A7}'}</div>
        <h3 className="text-xl font-bold mb-2">Coming soon</h3>
        <p className="text-slate-400 text-sm">{text}</p>
      </div>
    </div>
  );
}
