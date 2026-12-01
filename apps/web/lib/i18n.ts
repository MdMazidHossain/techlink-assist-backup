'use client';
import { useCallback, useEffect, useState } from 'react';

export type Lang = 'en' | 'bn';

const KEY = 'lang';
const EVENT = 'lang-change';

const en: Record<string, string> = {
  'nav.recruitment': 'Careers & Recruitment',
  'sa.dashboard': 'Platform Dashboard',
  'sa.companies': 'Companies',
  'sa.plans': 'Subscription Plans',
  'sa.users': 'All Users',
  'sa.revenue': 'Revenue',
  'sa.subscriptions': 'Subscriptions & Billing',
  'sa.support': 'Support Tickets',
  'sa.settings': 'Platform Settings',
  'sa.owner': 'Platform Owner',
  'nav.leavePolicy': 'Leave Policy',
  'nav.leaveBalance': 'Leave Balance',
  'nav.dashboard': 'Dashboard',
  'nav.myDashboard': 'My Dashboard',
  'nav.employees': 'Employees',
  'nav.emailCampaigns': 'Email Campaigns',
  'nav.leaveApprovals': 'Leave Approvals',
  'nav.attendance': 'Attendance',
  'nav.payroll': 'Payroll',
  'nav.organization': 'Organization',
  'nav.tickets': 'Tickets',
  'nav.assets': 'Assets',
  'nav.inventory': 'Inventory',
  'nav.inventoryRequests': 'Inventory Requests',
  'nav.serviceRequests': 'Service Requests',
  'nav.devices': 'Devices',
  'nav.troubleshooting': 'Troubleshooting',
  'nav.sla': 'SLA',
  'nav.maintenance': 'Maintenance',
  'nav.licenses': 'Licenses',
  'nav.knowledgeBase': 'Knowledge Base',
  'nav.reports': 'Reports',
  'nav.settings': 'Settings',
  'nav.helpSupport': 'Help & Support',
  'nav.auditLogs': 'Audit Logs',
  'nav.myTickets': 'My Tickets',
  'nav.newTicket': 'New Ticket',
  'nav.itServices': 'IT Services',
  'nav.myRequests': 'My Requests',
  'nav.myLeave': 'My Leave',
  'nav.myPayslips': 'My Payslips',
  'nav.myAssets': 'My Assets',
  'nav.platformSupport': 'Platform Support',
  'nav.billing': 'Billing',
  'nav.assignedTickets': 'Assigned Tickets',
  'nav.allTickets': 'All Tickets',

  'common.loading': 'Loading...',
  'common.save': 'Save changes',
  'common.saving': 'Saving...',
  'common.logout': 'Logout',
  'common.notSet': 'Not set',

  'settings.subtitle': 'Manage your company, billing, attendance rules and language',
  'settings.tab.general': 'General',
  'settings.tab.profile': 'My Profile',
  'settings.tab.billing': 'Billing',
  'settings.tab.attendance': 'Attendance',
  'settings.tab.language': 'Language',
  'settings.tab.platform': 'Platform',
  'settings.general.companyName': 'Company name',
  'settings.general.logo': 'Company logo',
  'settings.general.changeLogo': 'Change logo',
  'settings.general.logoHint': 'JPG, PNG or WEBP, up to 2 MB.',
  'settings.general.email': 'Contact email',
  'settings.general.phone': 'Contact phone',
  'settings.general.address': 'Address',
  'settings.general.saved': 'Company information saved',
  'settings.attendance.rules': 'Default rules',
  'settings.attendance.rulesHint': 'These rules apply to every employee who has no shift and no custom schedule.',
  'settings.attendance.shifts': 'Shifts',
  'settings.language.title': 'Language',
  'settings.language.hint': 'Choose the language of menus and labels. Your choice is saved on this device.',
  'settings.language.note': 'Menus, Settings, Profile and Help & Support are translated. More pages will follow.',

  'profile.title': 'My Profile',
  'profile.changePhoto': 'Change photo',
  'profile.uploading': 'Uploading...',
  'profile.photoHint': 'JPG, PNG or WEBP, up to 2 MB.',
  'profile.photoUpdated': 'Profile photo updated',
  'profile.email': 'Email',
  'profile.department': 'Department',
  'profile.designation': 'Designation',
  'profile.branch': 'Branch',
  'profile.shift': 'Shift',
  'profile.role': 'Role',
  'profile.defaultSchedule': 'Default schedule',
  'profile.customSchedule': 'Custom schedule',
  'profile.changePassword': 'Change password',
  'profile.currentPassword': 'Current password',
  'profile.newPassword': 'New password',
  'profile.confirmPassword': 'Confirm new password',
  'profile.passwordChanged': 'Password changed successfully',
  'profile.pwShort': 'New password must be at least 8 characters',
  'profile.pwMismatch': 'New password and confirm password do not match',

  'support.companyProfile': 'Company Profile',
  'support.email': 'Email',
  'support.phone': 'Phone',
  'support.address': 'Address',
  'support.editInSettings': 'Edit in Settings',

  'attendance.title': 'Attendance',
  'attendance.subtitle': 'Reports, employee schedules and holidays',
  'attendance.tab.reports': 'Reports',
  'attendance.tab.schedules': 'Employee Schedules',
  'attendance.tab.holidays': 'Holiday Calendar',
  'attendance.rulesInSettings': 'Shifts and default rules are now in Settings → Attendance',
};

const bn: Record<string, string> = {
  'nav.recruitment': 'নিয়োগ ও ক্যারিয়ার',
  'sa.dashboard': 'প্ল্যাটফর্ম ড্যাশবোর্ড',
  'sa.companies': 'কোম্পানি',
  'sa.plans': 'সাবস্ক্রিপশন প্ল্যান',
  'sa.users': 'সব ব্যবহারকারী',
  'sa.revenue': 'আয়',
  'sa.support': 'সাপোর্ট টিকেট',
  'sa.settings': 'প্ল্যাটফর্ম সেটিংস',
  'sa.owner': 'প্ল্যাটফর্ম মালিক',
  'nav.leavePolicy': 'ছুটির নীতি',
  'nav.leaveBalance': 'ছুটির ব্যালেন্স',
  'nav.dashboard': 'ড্যাশবোর্ড',
  'nav.myDashboard': 'আমার ড্যাশবোর্ড',
  'nav.employees': 'কর্মচারী',
  'nav.emailCampaigns': 'ইমেইল ক্যাম্পেইন',
  'nav.leaveApprovals': 'ছুটি অনুমোদন',
  'nav.attendance': 'হাজিরা',
  'nav.payroll': 'বেতন',
  'nav.organization': 'প্রতিষ্ঠান কাঠামো',
  'nav.tickets': 'টিকেট',
  'nav.assets': 'সম্পদ',
  'nav.inventory': 'ইনভেন্টরি',
  'nav.inventoryRequests': 'ইনভেন্টরি অনুরোধ',
  'nav.serviceRequests': 'সার্ভিস অনুরোধ',
  'nav.devices': 'ডিভাইস',
  'nav.troubleshooting': 'সমস্যা সমাধান',
  'nav.sla': 'এসএলএ',
  'nav.maintenance': 'রক্ষণাবেক্ষণ',
  'nav.licenses': 'লাইসেন্স',
  'nav.knowledgeBase': 'নলেজ বেস',
  'nav.reports': 'রিপোর্ট',
  'nav.settings': 'সেটিংস',
  'nav.helpSupport': 'সাহায্য ও সাপোর্ট',
  'nav.auditLogs': 'অডিট লগ',
  'nav.myTickets': 'আমার টিকেট',
  'nav.newTicket': 'নতুন টিকেট',
  'nav.itServices': 'আইটি সার্ভিস',
  'nav.myRequests': 'আমার অনুরোধ',
  'nav.myLeave': 'আমার ছুটি',
  'nav.myPayslips': 'আমার বেতন স্লিপ',
  'nav.myAssets': 'আমার সম্পদ',
  'nav.platformSupport': 'প্ল্যাটফর্ম সাপোর্ট',
  'nav.billing': 'বিলিং',
  'nav.assignedTickets': 'অ্যাসাইনকৃত টিকেট',
  'nav.allTickets': 'সব টিকেট',

  'common.loading': 'লোড হচ্ছে...',
  'common.save': 'পরিবর্তন সংরক্ষণ করুন',
  'common.saving': 'সংরক্ষণ হচ্ছে...',
  'common.logout': 'লগআউট',
  'common.notSet': 'নির্ধারণ করা হয়নি',

  'settings.subtitle': 'কোম্পানি, বিলিং, হাজিরার নিয়ম ও ভাষা পরিচালনা করুন',
  'settings.tab.general': 'সাধারণ',
  'settings.tab.profile': 'আমার প্রোফাইল',
  'settings.tab.billing': 'বিলিং',
  'settings.tab.attendance': 'হাজিরা',
  'settings.tab.language': 'ভাষা',
  'settings.tab.platform': 'প্ল্যাটফর্ম',
  'settings.general.companyName': 'কোম্পানির নাম',
  'settings.general.logo': 'কোম্পানির লোগো',
  'settings.general.changeLogo': 'লোগো পরিবর্তন করুন',
  'settings.general.logoHint': 'JPG, PNG বা WEBP, সর্বোচ্চ ২ এমবি।',
  'settings.general.email': 'যোগাযোগের ইমেইল',
  'settings.general.phone': 'যোগাযোগের ফোন',
  'settings.general.address': 'ঠিকানা',
  'settings.general.saved': 'কোম্পানির তথ্য সংরক্ষণ করা হয়েছে',
  'settings.attendance.rules': 'ডিফল্ট নিয়ম',
  'settings.attendance.rulesHint': 'যেসব কর্মচারীর কোনো শিফট বা নিজস্ব সময়সূচি নেই, এই নিয়ম তাদের সবার জন্য প্রযোজ্য।',
  'settings.attendance.shifts': 'শিফট',
  'settings.language.title': 'ভাষা',
  'settings.language.hint': 'মেনু ও লেবেলের ভাষা বেছে নিন। আপনার পছন্দ এই ডিভাইসে সংরক্ষিত থাকবে।',
  'settings.language.note': 'মেনু, সেটিংস, প্রোফাইল এবং সাহায্য ও সাপোর্ট বাংলায় পাওয়া যাবে। আরও পেজ পরে যোগ হবে।',

  'profile.title': 'আমার প্রোফাইল',
  'profile.changePhoto': 'ছবি পরিবর্তন করুন',
  'profile.uploading': 'আপলোড হচ্ছে...',
  'profile.photoHint': 'JPG, PNG বা WEBP, সর্বোচ্চ ২ এমবি।',
  'profile.photoUpdated': 'প্রোফাইল ছবি আপডেট হয়েছে',
  'profile.email': 'ইমেইল',
  'profile.department': 'বিভাগ',
  'profile.designation': 'পদবি',
  'profile.branch': 'শাখা',
  'profile.shift': 'শিফট',
  'profile.role': 'ভূমিকা',
  'profile.defaultSchedule': 'ডিফল্ট সময়সূচি',
  'profile.customSchedule': 'নিজস্ব সময়সূচি',
  'profile.changePassword': 'পাসওয়ার্ড পরিবর্তন',
  'profile.currentPassword': 'বর্তমান পাসওয়ার্ড',
  'profile.newPassword': 'নতুন পাসওয়ার্ড',
  'profile.confirmPassword': 'নতুন পাসওয়ার্ড নিশ্চিত করুন',
  'profile.passwordChanged': 'পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে',
  'profile.pwShort': 'নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে',
  'profile.pwMismatch': 'নতুন পাসওয়ার্ড ও নিশ্চিতকরণ পাসওয়ার্ড মিলছে না',

  'support.companyProfile': 'কোম্পানির প্রোফাইল',
  'support.email': 'ইমেইল',
  'support.phone': 'ফোন',
  'support.address': 'ঠিকানা',
  'support.editInSettings': 'সেটিংসে পরিবর্তন করুন',

  'attendance.title': 'হাজিরা',
  'attendance.subtitle': 'রিপোর্ট, কর্মচারীর সময়সূচি ও ছুটির দিন',
  'attendance.tab.reports': 'রিপোর্ট',
  'attendance.tab.schedules': 'কর্মচারীর সময়সূচি',
  'attendance.tab.holidays': 'ছুটির ক্যালেন্ডার',
  'attendance.rulesInSettings': 'শিফট ও ডিফল্ট নিয়ম এখন সেটিংস → হাজিরা ট্যাবে আছে',
};

export const translations: Record<Lang, Record<string, string>> = { en, bn };

export function useLang() {
  const [lang, setLangState] = useState<Lang>('en');

  useEffect(() => {
    const read = () => {
      let v: string | null = null;
      try { v = localStorage.getItem(KEY); } catch (e) { /* ignore */ }
      const next: Lang = v === 'bn' ? 'bn' : 'en';
      setLangState(next);
      document.documentElement.lang = next;
    };
    read();
    window.addEventListener(EVENT, read);
    window.addEventListener('storage', read);
    return () => {
      window.removeEventListener(EVENT, read);
      window.removeEventListener('storage', read);
    };
  }, []);

  const setLang = useCallback((l: Lang) => {
    try { localStorage.setItem(KEY, l); } catch (e) { /* ignore */ }
    window.dispatchEvent(new Event(EVENT));
  }, []);

  const t = useCallback(
    (key: string): string => translations[lang][key] || translations.en[key] || key,
    [lang],
  );

  return { lang, setLang, t };
}