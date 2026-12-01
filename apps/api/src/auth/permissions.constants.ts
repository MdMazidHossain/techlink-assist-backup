export const ALL_PERMISSIONS = [
  // ===== TICKETS =====
  { key: 'create_ticket', label: 'Create Tickets', description: 'Create support tickets', category: 'Tickets' },
  { key: 'view_own_tickets', label: 'View Own Tickets', description: 'See tickets created by them', category: 'Tickets' },
  { key: 'view_all_tickets', label: 'View All Tickets', description: 'See all company tickets', category: 'Tickets' },
  { key: 'assign_ticket', label: 'Assign Tickets', description: 'Assign tickets to users', category: 'Tickets' },
  { key: 'delete_ticket', label: 'Delete Tickets', description: 'Delete any ticket', category: 'Tickets' },

  // ===== ASSETS =====
  { key: 'view_own_assets', label: 'View Own Assets', description: 'See assets assigned to them', category: 'Assets' },
  { key: 'view_all_assets', label: 'View All Assets', description: 'See all company assets', category: 'Assets' },
  { key: 'create_asset', label: 'Create Assets', description: 'Add new assets', category: 'Assets' },
  { key: 'assign_asset', label: 'Assign Assets', description: 'Assign assets to employees', category: 'Assets' },
  { key: 'delete_asset', label: 'Delete Assets', description: 'Delete assets', category: 'Assets' },

  // ===== EMPLOYEES =====
  { key: 'view_employees', label: 'View Employees', description: 'See employee list', category: 'Employees' },
  { key: 'create_employee', label: 'Create Employees', description: 'Add new employees', category: 'Employees' },
  { key: 'edit_employee', label: 'Edit Employees', description: 'Modify employee details', category: 'Employees' },
  { key: 'delete_employee', label: 'Delete Employees', description: 'Remove employees', category: 'Employees' },

  // ===== SERVICE CATALOG =====
  { key: 'request_service', label: 'Request IT Service', description: 'Request laptops, software, etc.', category: 'Services' },
  { key: 'approve_service', label: 'Approve Service Requests', description: 'Approve/reject service requests', category: 'Services' },
  { key: 'manage_service_catalog', label: 'Manage Service Catalog', description: 'Create/edit service items', category: 'Services' },

  // ===== LEAVE =====
  { key: 'request_leave', label: 'Request Leave', description: 'Submit leave requests', category: 'Leave' },
  { key: 'approve_leave', label: 'Approve Leave', description: 'Approve/reject leave requests', category: 'Leave' },

  // ===== TROUBLESHOOTING =====
  { key: 'use_troubleshooting', label: 'Use Troubleshooting', description: 'Run diagnostics and fixes', category: 'Troubleshooting' },

  // ===== KNOWLEDGE BASE =====
  { key: 'view_kb', label: 'View Knowledge Base', description: 'Read KB articles', category: 'Knowledge Base' },
  { key: 'manage_kb', label: 'Manage Knowledge Base', description: 'Create/edit KB articles', category: 'Knowledge Base' },

  // ===== INVENTORY =====
  { key: 'view_inventory', label: 'View Inventory', description: 'See inventory items', category: 'Inventory' },
  { key: 'manage_inventory', label: 'Manage Inventory', description: 'Add/edit/delete inventory', category: 'Inventory' },
  { key: 'stock_in_out', label: 'Stock In/Out', description: 'Add or remove stock', category: 'Inventory' },

  // ===== EMAIL =====
  { key: 'send_email_campaign', label: 'Send Email Campaigns', description: 'Send bulk emails', category: 'Email' },

  // ===== REPORTS =====
  { key: 'view_reports', label: 'View Reports', description: 'See reports and analytics', category: 'Reports' },
  { key: 'export_reports', label: 'Export Reports', description: 'Export reports as CSV', category: 'Reports' },

  // ===== AUDIT =====
  { key: 'view_audit_logs', label: 'View Audit Logs', description: 'See audit history', category: 'Audit' },

  // ===== ORGANIZATION =====
  { key: 'view_organization', label: 'View Organization', description: 'See org structure', category: 'Organization' },
  { key: 'manage_organization', label: 'Manage Organization', description: 'Create/edit departments/branches', category: 'Organization' },

  // ===== SUPPORT =====
  { key: 'contact_support', label: 'Contact Platform Support', description: 'Create support tickets to TechLink Assist', category: 'Support' },

  // ===== BILLING =====
  { key: 'view_billing', label: 'View Billing', description: 'See subscription and invoices', category: 'Billing' },

  // ===== DEVICES =====
  { key: 'view_devices', label: 'View Devices', description: 'See monitored devices', category: 'Devices' },

  // ===== ATTENDANCE & PAYROLL =====
  { key: 'USE_ATTENDANCE', label: 'Use Attendance (Clock In/Out)', description: 'Clock in and clock out every day', category: 'Attendance' },
  { key: 'VIEW_ATTENDANCE_REPORTS', label: 'View Attendance Reports', description: 'See daily and monthly attendance reports of all employees', category: 'Attendance' },
  { key: 'VIEW_PAYSLIP', label: 'View My Payslips', description: 'See and download your own salary slips', category: 'Payroll' },
  { key: 'MANAGE_PAYROLL', label: 'Manage Payroll', description: 'Set salaries, generate payroll and send salary slips', category: 'Payroll' },

  // ===== ISP & NETWORK (shown only for companies that have ISP modules) =====
  { key: 'mikrotik_view', label: 'View MikroTik Routers', description: 'See MikroTik routers and their status', category: 'ISP Network' },
  { key: 'mikrotik_manage', label: 'Manage MikroTik Routers', description: 'Add, edit and delete MikroTik routers', category: 'ISP Network' },
  { key: 'olt_view', label: 'View OLT Monitoring', description: 'See OLT and ONU monitoring', category: 'ISP Network' },
  { key: 'olt_manage', label: 'Manage OLTs', description: 'Add, edit and delete OLTs', category: 'ISP Network' },
  { key: 'billing_view', label: 'View ISP Billing', description: 'See subscriber invoices and payments', category: 'ISP Billing' },
  { key: 'billing_manage', label: 'Manage ISP Billing', description: 'Generate invoices and record payments', category: 'ISP Billing' },
  { key: 'customer_view', label: 'View Subscribers', description: 'See subscribers and packages', category: 'ISP Customers' },
  { key: 'customer_manage', label: 'Manage Subscribers', description: 'Add, edit and delete subscribers and packages', category: 'ISP Customers' },
  { key: 'noc_dashboard_view', label: 'NOC Dashboard', description: 'See the Network Operations Center dashboard', category: 'ISP Dashboards' },
  { key: 'technician_dashboard_view', label: 'Technician Dashboard', description: 'See the field technician dashboard', category: 'ISP Dashboards' },
];

// SAME base permissions for both Employee and Technician
// Admin can customize after creation
export const DEFAULT_BASE_PERMISSIONS = [
  'create_ticket',
  'view_own_tickets',
  'view_own_assets',
  'use_troubleshooting',
  'request_service',
  'view_kb',
  'request_leave',
  'view_inventory',
  'view_organization',
  'contact_support',
  'VIEW_PAYSLIP',
];

export const DEFAULT_EMPLOYEE_PERMISSIONS = DEFAULT_BASE_PERMISSIONS;
export const DEFAULT_TECHNICIAN_PERMISSIONS = DEFAULT_BASE_PERMISSIONS;

export function getPermissionsByCategory() {
  const grouped: Record<string, any[]> = {};
  for (const p of ALL_PERMISSIONS) {
    if (!grouped[p.category]) grouped[p.category] = [];
    grouped[p.category].push(p);
  }
  return grouped;
}

