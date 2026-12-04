import type {
  PermissionRecord,
  RoleName,
  RoleRecord,
  SessionUser,
} from '../roles.types';

// Temporary development data for T-104. Not a real database and not real users.
// TODO(T-001): remove when the database is merged (the real roles, permissions
// and role_permissions rows come from the seed in T-082).
// TODO(T-101): remove the stub users when real sign-in and sessions are merged.

export const STUB_ROLES: RoleRecord[] = [
  { roleId: '00000000-0000-4000-8000-0000000000e1', roleName: 'employee' },
  {
    roleId: '00000000-0000-4000-8000-0000000000e2',
    roleName: 'department_manager',
  },
  {
    roleId: '00000000-0000-4000-8000-0000000000e3',
    roleName: 'top_management',
  },
  {
    roleId: '00000000-0000-4000-8000-0000000000e4',
    roleName: 'system_administrator',
  },
];

const ALL: RoleName[] = [
  'employee',
  'department_manager',
  'top_management',
  'system_administrator',
];
const EMP: RoleName[] = ['employee'];
const MGR: RoleName[] = ['department_manager'];
const EMP_MGR: RoleName[] = ['employee', 'department_manager'];
const TOP: RoleName[] = ['top_management'];
const ADMIN: RoleName[] = ['system_administrator'];
const NONE: RoleName[] = [];

/**
 * operationId · Arabic name · roles granted — copied from the tables in docs/api.md.
 * `login` is not a permission (it runs before sign-in). The two sensitive-review
 * operations use the user's `review_sensitive` flag, so no role gets them here.
 */
const CATALOG: [string, string, RoleName[]][] = [
  ['logout', 'تسجيل الخروج', ALL],
  ['getCurrentUser', 'بيانات المستخدم الحالي ودوره', ALL],
  ['changeMyPassword', 'تغيير كلمة المرور', ALL],
  ['listUsers', 'قائمة المستخدمين', ADMIN],
  ['createUser', 'إضافة مستخدم', ADMIN],
  ['getUser', 'عرض مستخدم', ADMIN],
  ['updateUser', 'تعديل مستخدم', ADMIN],
  ['deactivateUser', 'إيقاف مستخدم', ADMIN],
  ['resetUserPassword', 'تعيين كلمة مرور مؤقتة لمستخدم', ADMIN],
  ['listRoles', 'قائمة الأدوار', ADMIN],
  ['listPermissions', 'قائمة الصلاحيات', ADMIN],
  ['updateRolePermissions', 'تعديل صلاحيات دور', ADMIN],
  ['listSettings', 'عرض إعدادات النظام', ADMIN],
  ['updateSetting', 'تعديل إعداد', ADMIN],
  ['createRequest', 'تقديم طلب أو شكوى', EMP],
  ['uploadRequestDocument', 'إرفاق مستند بالطلب', EMP],
  ['downloadRequestDocument', 'تحميل مستند مرفق', EMP_MGR],
  ['listMyRequests', 'طلباتي', EMP],
  ['getRequest', 'تفاصيل الطلب وحالته', EMP_MGR],
  ['getRequestHistory', 'سجل تغيّر حالة الطلب', EMP_MGR],
  [
    'getRequestStatusReport',
    'تقرير حالة الطلبات',
    ['employee', 'top_management'],
  ],
  ['closeRequest', 'تأكيد الحل وإغلاق الطلب', EMP],
  ['listSensitiveRequests', 'الشكاوى الحساسة بانتظار المراجعة', NONE],
  ['releaseSensitiveRequest', 'تحويل الشكوى الحساسة بعد المراجعة', NONE],
  ['listDepartmentRequests', 'طلبات قسمي', MGR],
  ['listDepartmentMembers', 'موظفو قسمي', MGR],
  ['assignRequest', 'إسناد الطلب لمعالج', MGR],
  ['updateRequestStatus', 'تحديث حالة الطلب', MGR],
  ['listDepartments', 'قائمة الأقسام', ADMIN],
  ['createDepartment', 'إضافة قسم', ADMIN],
  ['updateDepartment', 'تعديل قسم', ADMIN],
  ['deactivateDepartment', 'إيقاف قسم', ADMIN],
  ['listMyNotifications', 'إشعاراتي', ALL],
  ['markNotificationRead', 'تعليم إشعار كمقروء', ALL],
  ['markAllNotificationsRead', 'تعليم الكل كمقروء', ALL],
  ['listSystemLogs', 'سجلات النظام', ADMIN],
  ['getSystemLog', 'تفاصيل سجل', ADMIN],
  ['listInsights', 'رؤى الشركة', TOP],
  ['getInsight', 'تفاصيل رؤية', TOP],
  ['listKpis', 'مؤشرات الأداء', TOP],
  ['getOperationalPerformance', 'الأداء التشغيلي', TOP],
  ['listDetectedIssues', 'المشكلات المكتشفة', TOP],
  ['getDetectedIssue', 'تفاصيل مشكلة', TOP],
  ['listOpportunities', 'الفرص المحددة', TOP],
  ['listAnomalies', 'الحالات الشاذة', TOP],
  ['listTrends', 'الاتجاهات', TOP],
  ['listAnalysisRuns', 'عمليات التحليل', TOP],
  ['getAnalysisRun', 'نتائج عملية تحليل', TOP],
  ['runAnalysis', 'تشغيل تحليل عند الطلب', TOP],
  ['askAi', 'اسأل محور', ALL],
  ['listAskAiQuestions', 'أسئلتي السابقة', ALL],
  ['listRecommendations', 'توصيات الذكاء الاصطناعي', TOP],
  ['getRecommendation', 'تفاصيل توصية', TOP],
  ['generateManagementReport', 'إنشاء تقرير إداري', TOP],
  ['listManagementReports', 'التقارير الإدارية', TOP],
  ['getManagementReport', 'عرض تقرير إداري', TOP],
];

function permissionId(index: number): string {
  return `00000000-0000-4000-8000-${(0x100000000000 + index + 1).toString(16)}`;
}

export const STUB_PERMISSIONS: PermissionRecord[] = CATALOG.map(
  ([permissionKey, description], i) => ({
    permissionId: permissionId(i),
    permissionKey,
    description,
  }),
);

/** role_id → permission_ids (the role_permissions rows). */
export function stubRolePermissions(): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  for (const role of STUB_ROLES) map.set(role.roleId, new Set());
  CATALOG.forEach(([, , roles], i) => {
    for (const roleName of roles) {
      const role = STUB_ROLES.find((r) => r.roleName === roleName);
      if (role) map.get(role.roleId)!.add(permissionId(i));
    }
  });
  return map;
}

export const STUB_SESSION_USERS: SessionUser[] = [
  {
    userId: '00000000-0000-4000-8000-0000000000c1',
    name: 'نورة (مدير النظام)',
    role: 'system_administrator',
    departmentId: null,
  },
  {
    userId: '00000000-0000-4000-8000-0000000000c2',
    name: 'فهد (موظف)',
    role: 'employee',
    departmentId: '00000000-0000-4000-8000-0000000000d1',
  },
  {
    userId: '00000000-0000-4000-8000-0000000000c3',
    name: 'ريم (مدير قسم)',
    role: 'department_manager',
    departmentId: '00000000-0000-4000-8000-0000000000d1',
  },
  {
    userId: '00000000-0000-4000-8000-0000000000c4',
    name: 'ماجد (الإدارة العليا)',
    role: 'top_management',
    departmentId: null,
  },
];
