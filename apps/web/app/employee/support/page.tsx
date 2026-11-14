'use client';

export default function Page() {
  return (
    <div className="p-4 md:p-8">
      <h2 className="text-2xl md:text-3xl font-bold mb-6">🎫 Platform Support</h2>
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-8 text-center">
        <p className="text-slate-400">This feature is available based on your permissions.</p>
        <p className="text-sm text-slate-500 mt-2">Admin can grant you access from the Employees page.</p>
      </div>
    </div>
  );
}
