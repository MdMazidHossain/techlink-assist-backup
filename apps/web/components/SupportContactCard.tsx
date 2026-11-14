import { SUPPORT_CONTACT } from '../lib/supportContact';

export default function SupportContactCard() {
  const c = SUPPORT_CONTACT;

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 md:p-6 mb-6">
      <div className="flex items-center gap-3 mb-5">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center font-bold">T</div>
        <div>
          <h3 className="font-semibold">{c.name} Support</h3>
          <p className="text-xs text-slate-400">Reach our team any time you need help</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
        <div className="bg-slate-900 border border-slate-700 rounded-lg p-4">
          <p className="text-xs text-slate-500 mb-1">📧 Email</p>
          <a href={'mailto:' + c.email} className="text-blue-400 hover:text-blue-300 break-all">{c.email}</a>
        </div>
        <div className="bg-slate-900 border border-slate-700 rounded-lg p-4">
          <p className="text-xs text-slate-500 mb-1">📞 Phone / WhatsApp</p>
          <a href={c.phoneLink} className="text-blue-400 hover:text-blue-300">{c.phone}</a>
        </div>
        <div className="bg-slate-900 border border-slate-700 rounded-lg p-4">
          <p className="text-xs text-slate-500 mb-1">📍 Address</p>
          <p>{c.address}</p>
        </div>
        <div className="bg-slate-900 border border-slate-700 rounded-lg p-4">
          <p className="text-xs text-slate-500 mb-1">🌐 Facebook</p>
          <a href={c.facebook} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:text-blue-300">Visit our page</a>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 mt-5">
        <a href={c.whatsapp} target="_blank" rel="noopener noreferrer" className="px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold text-sm">Chat on WhatsApp</a>
        <a href={'mailto:' + c.email} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold text-sm">Send Email</a>
      </div>
    </div>
  );
}