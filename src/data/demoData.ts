import type {
  ActivityLog,
  Comment,
  Decision,
  NotificationItem,
  Organization,
  Project,
  Task,
  TaskStatus,
  PriorityLevel,
  User,
  WorkspaceSnapshot,
} from '../types/nexora.ts';
import { DEFAULT_PROJECT_TEMPLATES } from '../utils/templates.ts';
import { recalculateProjectsProgress } from '../utils/risk.ts';
import avatarAlexImg from '../assets/images/avatar_alex_1798781477045.jpg';
import avatarSarahImg from '../assets/images/avatar_sarah_1798781477452.jpg';
import avatarDavidImg from '../assets/images/avatar_david_1798781478240.jpg';
import avatarEmilyImg from '../assets/images/avatar_emily_1798781478601.jpg';

function isoOffset(daysFromNow: number, hoursOffset = 0): string {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + daysFromNow);
  date.setHours(date.getHours() + hoursOffset);
  return date.toISOString();
}

const ORG_ID = 'org-technova';

export function buildTechNovaDemoSnapshot(): WorkspaceSnapshot {
  const organization: Organization = {
    id: ORG_ID,
    name: 'TechNova Solutions',
    industry: 'Enterprise Software & Cloud Engineering',
    description:
      'Product engineering and digital delivery studio partnering with mid-market and enterprise teams on web platforms, mobile apps, and cloud infrastructure.',
    website: 'https://technova-demo.example.com',
    ownerId: 'u-alex',
    timezone: 'UTC-08:00 (Pacific Time)',
    createdAt: isoOffset(-180),
  };

  const defaultPrefs = {
    taskAssigned: true,
    deadlineChanged: true,
    taskCompleted: true,
    comments: true,
    projectUpdates: true,
    memberJoined: true,
  };

  const members: User[] = [
    {
      id: 'u-alex',
      name: 'Alex Johnson',
      email: 'alex.johnson@technova.example.com',
      role: 'Admin',
      jobTitle: 'VP of Delivery & Admin',
      department: 'Executive',
      organizationId: ORG_ID,
      avatarUrl: avatarAlexImg,
      bio: 'Leads delivery governance, portfolio staffing, and client partnerships across TechNova Solutions.',
      notificationPrefs: defaultPrefs,
      createdAt: isoOffset(-180),
    },
    {
      id: 'u-sarah',
      name: 'Sarah Williams',
      email: 'sarah.williams@technova.example.com',
      role: 'Project Manager',
      jobTitle: 'Senior Project Manager',
      department: 'Program Management',
      organizationId: ORG_ID,
      avatarUrl: avatarSarahImg,
      bio: 'Coordinates platform redesign, analytics delivery, and stakeholder communication cadences.',
      notificationPrefs: defaultPrefs,
      createdAt: isoOffset(-165),
    },
    {
      id: 'u-david',
      name: 'David Miller',
      email: 'david.miller@technova.example.com',
      role: 'Team Member',
      jobTitle: 'Senior Full-Stack Developer',
      department: 'Engineering',
      organizationId: ORG_ID,
      avatarUrl: avatarDavidImg,
      bio: 'Focuses on API architecture, React performance, and distributed task processing.',
      notificationPrefs: defaultPrefs,
      createdAt: isoOffset(-150),
    },
    {
      id: 'u-emily',
      name: 'Emily Brown',
      email: 'emily.brown@technova.example.com',
      role: 'Team Member',
      jobTitle: 'Lead UI/UX Designer',
      department: 'Design',
      organizationId: ORG_ID,
      avatarUrl: avatarEmilyImg,
      bio: 'Builds accessible component systems, workflow prototypes, and research-backed interfaces.',
      notificationPrefs: defaultPrefs,
      createdAt: isoOffset(-140),
    },
    {
      id: 'u-james',
      name: 'James Wilson',
      email: 'james.wilson@technova.example.com',
      role: 'Team Member',
      jobTitle: 'QA Automation Tester',
      department: 'Quality Assurance',
      organizationId: ORG_ID,
      bio: 'Owns end-to-end regression suites, API contract validation, and release sign-off.',
      notificationPrefs: defaultPrefs,
      createdAt: isoOffset(-132),
    },
    {
      id: 'u-olivia',
      name: 'Olivia Taylor',
      email: 'olivia.taylor@technova.example.com',
      role: 'Team Member',
      jobTitle: 'Mobile Developer',
      department: 'Engineering',
      organizationId: ORG_ID,
      bio: 'Builds native-quality mobile experiences and offline-first sync engines.',
      notificationPrefs: defaultPrefs,
      createdAt: isoOffset(-120),
    },
    {
      id: 'u-daniel',
      name: 'Daniel Thomas',
      email: 'daniel.thomas@technova.example.com',
      role: 'Project Manager',
      jobTitle: 'Project Manager',
      department: 'Program Management',
      organizationId: ORG_ID,
      bio: 'Drives compliance readiness, ERP planning, and cross-team dependency resolution.',
      notificationPrefs: defaultPrefs,
      createdAt: isoOffset(-115),
    },
    {
      id: 'u-sophia',
      name: 'Sophia Martin',
      email: 'sophia.martin@technova.example.com',
      role: 'Team Member',
      jobTitle: 'Business Analyst',
      department: 'Strategy & Product',
      organizationId: ORG_ID,
      bio: 'Translates business goals into clear acceptance criteria, KPIs, and product specs.',
      notificationPrefs: defaultPrefs,
      createdAt: isoOffset(-108),
    },
    {
      id: 'u-noah',
      name: 'Noah Anderson',
      email: 'noah.anderson@technova.example.com',
      role: 'Team Member',
      jobTitle: 'DevOps Engineer',
      department: 'Infrastructure',
      organizationId: ORG_ID,
      bio: 'Manages CI/CD pipelines, container security, monitoring, and cloud reliability.',
      notificationPrefs: defaultPrefs,
      createdAt: isoOffset(-95),
    },
    {
      id: 'u-chloe',
      name: 'Chloe Martinez',
      email: 'chloe.martinez@technova.example.com',
      role: 'Team Member',
      jobTitle: 'Frontend Developer',
      department: 'Engineering',
      organizationId: ORG_ID,
      bio: 'Specializes in interactive data visualizations, design systems, and accessibility.',
      notificationPrefs: defaultPrefs,
      createdAt: isoOffset(-82),
    },
    {
      id: 'u-liam',
      name: 'Liam Jackson',
      email: 'liam.jackson@technova.example.com',
      role: 'Team Member',
      jobTitle: 'Backend Developer',
      department: 'Engineering',
      organizationId: ORG_ID,
      bio: 'Designs relational & document schemas, authentication services, and webhook engines.',
      notificationPrefs: defaultPrefs,
      createdAt: isoOffset(-70),
    },
    {
      id: 'u-mia',
      name: 'Mia Thompson',
      email: 'mia.thompson@technova.example.com',
      role: 'Team Member',
      jobTitle: 'Technical Content Strategist',
      department: 'Product & Brand',
      organizationId: ORG_ID,
      bio: 'Crafts onboarding copy, documentation hubs, release notes, and brand messaging.',
      notificationPrefs: defaultPrefs,
      createdAt: isoOffset(-55),
    },
  ];

  // Exactly 8 projects: 5 Active, 2 Completed, 1 On Hold
  const rawProjects: Project[] = [
    {
      id: 'p-cloud',
      organizationId: ORG_ID,
      code: 'TN-01',
      title: 'Cloud Platform Redesign',
      description:
        'Modernize the flagship customer console with streamlined navigation, unified design tokens, and faster dashboard rendering.',
      startDate: isoOffset(-38),
      dueDate: isoOffset(18),
      priority: 'Critical',
      status: 'Active',
      managerId: 'u-sarah',
      memberIds: ['u-sarah', 'u-david', 'u-emily', 'u-chloe', 'u-james'],
      progress: 0,
      category: 'Web Platform',
      budget: '$145,000',
      createdAt: isoOffset(-40),
      updatedAt: isoOffset(-1),
    },
    {
      id: 'p-mobile',
      organizationId: ORG_ID,
      code: 'TN-02',
      title: 'Mobile Banking App v3',
      description:
        'Deliver biometric authentication, instant transfer alerts, and redesigned spending insights for iOS and Android.',
      startDate: isoOffset(-30),
      dueDate: isoOffset(26),
      priority: 'High',
      status: 'Active',
      managerId: 'u-sarah',
      memberIds: ['u-sarah', 'u-olivia', 'u-liam', 'u-emily', 'u-james'],
      progress: 0,
      category: 'Mobile App',
      budget: '$190,000',
      createdAt: isoOffset(-32),
      updatedAt: isoOffset(-1),
    },
    {
      id: 'p-analytics',
      organizationId: ORG_ID,
      code: 'TN-03',
      title: 'Enterprise Analytics Suite',
      description:
        'Multi-tenant executive reporting workspace featuring customizable KPI tiles, CSV exports, and scheduled summaries.',
      startDate: isoOffset(-24),
      dueDate: isoOffset(14),
      priority: 'High',
      status: 'Active',
      managerId: 'u-daniel',
      memberIds: ['u-daniel', 'u-david', 'u-chloe', 'u-sophia', 'u-liam'],
      progress: 0,
      category: 'Data & BI',
      budget: '$112,000',
      createdAt: isoOffset(-26),
      updatedAt: isoOffset(-2),
    },
    {
      id: 'p-onboarding',
      organizationId: ORG_ID,
      code: 'TN-04',
      title: 'Customer Onboarding Portal',
      description:
        'Self-serve workspace setup flow guiding new enterprise clients through SSO, team invites, and initial data import.',
      startDate: isoOffset(-16),
      dueDate: isoOffset(22),
      priority: 'Medium',
      status: 'Active',
      managerId: 'u-sarah',
      memberIds: ['u-sarah', 'u-sophia', 'u-emily', 'u-mia', 'u-chloe'],
      progress: 0,
      category: 'Customer Experience',
      budget: '$68,000',
      createdAt: isoOffset(-18),
      updatedAt: isoOffset(-1),
    },
    {
      id: 'p-security',
      organizationId: ORG_ID,
      code: 'TN-05',
      title: 'Security Compliance Audit',
      description:
        'SOC 2 Type II readiness controls covering role-based access enforcement, audit logging, encryption, and vendor reviews.',
      startDate: isoOffset(-20),
      dueDate: isoOffset(9),
      priority: 'Critical',
      status: 'Active',
      managerId: 'u-daniel',
      memberIds: ['u-daniel', 'u-noah', 'u-liam', 'u-james', 'u-david'],
      progress: 0,
      category: 'Security',
      budget: '$84,000',
      createdAt: isoOffset(-22),
      updatedAt: isoOffset(0),
    },
    {
      id: 'p-knowledge',
      organizationId: ORG_ID,
      code: 'TN-06',
      title: 'Internal Knowledge Hub',
      description:
        'Searchable engineering playbook, onboarding manuals, and architectural decision archive for all TechNova squads.',
      startDate: isoOffset(-75),
      dueDate: isoOffset(-18),
      priority: 'Medium',
      status: 'Completed',
      managerId: 'u-daniel',
      memberIds: ['u-daniel', 'u-mia', 'u-sophia', 'u-chloe'],
      progress: 100,
      category: 'Internal Tools',
      budget: '$42,000',
      createdAt: isoOffset(-78),
      updatedAt: isoOffset(-18),
    },
    {
      id: 'p-brand',
      organizationId: ORG_ID,
      code: 'TN-07',
      title: 'Q4 Brand Refresh',
      description:
        'Updated visual identity system, typography guidelines, presentation templates, and refreshed public landing pages.',
      startDate: isoOffset(-64),
      dueDate: isoOffset(-8),
      priority: 'Low',
      status: 'Completed',
      managerId: 'u-sarah',
      memberIds: ['u-sarah', 'u-emily', 'u-mia', 'u-chloe'],
      progress: 100,
      category: 'Brand & Design',
      budget: '$55,000',
      createdAt: isoOffset(-66),
      updatedAt: isoOffset(-8),
    },
    {
      id: 'p-erp',
      organizationId: ORG_ID,
      code: 'TN-08',
      title: 'Legacy ERP Data Migration',
      description:
        'Phased extraction, cleansing, and validation of legacy billing and inventory records into the cloud warehouse.',
      startDate: isoOffset(-42),
      dueDate: isoOffset(45),
      priority: 'Medium',
      status: 'On Hold',
      managerId: 'u-daniel',
      memberIds: ['u-daniel', 'u-noah', 'u-sophia', 'u-david'],
      progress: 0,
      category: 'Infrastructure',
      budget: '$128,000',
      createdAt: isoOffset(-44),
      updatedAt: isoOffset(-5),
    },
  ];

  // Exactly 64 tasks (8 per project)
  interface SeedTask {
    id: string;
    p: string;
    code: string;
    title: string;
    desc: string;
    status: TaskStatus;
    priority: PriorityLevel;
    assignee: string;
    reporter: string;
    start: number;
    due: number;
    hours: number;
    labels: string[];
    deps?: string[];
    subtasks?: string[];
  }

  const seedTasks: SeedTask[] = [
    // TN-01 Cloud Platform Redesign (8)
    { id: 't-01', p: 'p-cloud', code: 'TN-101', title: 'Audit legacy navigation hierarchy', desc: 'Catalog current routes, click depths, and top user drop-off screens.', status: 'Completed', priority: 'High', assignee: 'u-emily', reporter: 'u-sarah', start: -36, due: -28, hours: 8, labels: ['UX', 'Research'], subtasks: ['Interview 6 enterprise users', 'Map route inventory'] },
    { id: 't-02', p: 'p-cloud', code: 'TN-102', title: 'Design token & color contrast spec', desc: 'Establish light/dark neutral tokens meeting WCAG AA 4.5:1 contrast.', status: 'Completed', priority: 'High', assignee: 'u-emily', reporter: 'u-sarah', start: -28, due: -20, hours: 10, labels: ['Design System'], subtasks: ['Define surface scales', 'Validate dark mode ink'] },
    { id: 't-03', p: 'p-cloud', code: 'TN-103', title: 'Build responsive sidebar & topbar shell', desc: 'Implement collapsible desktop rail and mobile drawer with focus traps.', status: 'Completed', priority: 'High', assignee: 'u-chloe', reporter: 'u-sarah', start: -20, due: -12, hours: 14, labels: ['Frontend'], subtasks: ['Keyboard shortcuts', 'Mobile drawer animation'] },
    { id: 't-04', p: 'p-cloud', code: 'TN-104', title: 'Optimize dashboard API query caching', desc: 'Reduce P95 aggregation latency by consolidating MongoDB pipelines.', status: 'In Progress', priority: 'Critical', assignee: 'u-david', reporter: 'u-sarah', start: -10, due: -2, hours: 16, labels: ['Backend', 'Performance'], subtasks: ['Profile slow queries', 'Add compound indexes'] },
    { id: 't-05', p: 'p-cloud', code: 'TN-105', title: 'Refactor table virtualization layer', desc: 'Ensure 5,000+ project rows scroll smoothly without frame drops.', status: 'In Review', priority: 'High', assignee: 'u-chloe', reporter: 'u-sarah', start: -8, due: 2, hours: 12, labels: ['Frontend'], deps: ['t-03'] },
    { id: 't-06', p: 'p-cloud', code: 'TN-106', title: 'Implement workspace keyboard command menu', desc: 'Quick jump across projects, tasks, and team members via Cmd+K.', status: 'In Progress', priority: 'Medium', assignee: 'u-david', reporter: 'u-alex', start: -5, due: 6, hours: 10, labels: ['Frontend', 'UX'] },
    { id: 't-07', p: 'p-cloud', code: 'TN-107', title: 'Regression pass on redesigned console', desc: 'Verify dark mode, responsive breakpoints, and RBAC visibility.', status: 'To Do', priority: 'High', assignee: 'u-james', reporter: 'u-sarah', start: 4, due: 12, hours: 12, labels: ['QA'], deps: ['t-04', 't-05'] },
    { id: 't-08', p: 'p-cloud', code: 'TN-108', title: 'Roll out beta cohort feature flags', desc: 'Enable new console gradually for 15% of enterprise accounts.', status: 'To Do', priority: 'Critical', assignee: 'u-noah', reporter: 'u-alex', start: 12, due: 18, hours: 6, labels: ['DevOps', 'Launch'], deps: ['t-07'] },

    // TN-02 Mobile Banking App v3 (8)
    { id: 't-09', p: 'p-mobile', code: 'TN-201', title: 'Biometric authentication flow spec', desc: 'Define FaceID/TouchID fallback and session refresh timing.', status: 'Completed', priority: 'Critical', assignee: 'u-olivia', reporter: 'u-sarah', start: -28, due: -21, hours: 8, labels: ['Mobile', 'Security'] },
    { id: 't-10', p: 'p-mobile', code: 'TN-202', title: 'Card transaction list redesign', desc: 'Display merchant categories, running balance, and pending indicators.', status: 'Completed', priority: 'High', assignee: 'u-emily', reporter: 'u-sarah', start: -24, due: -15, hours: 12, labels: ['Design', 'Mobile'] },
    { id: 't-11', p: 'p-mobile', code: 'TN-203', title: 'Integrate push notification webhook', desc: 'Dispatch instant transfer alerts with retry and deduplication keys.', status: 'In Progress', priority: 'Critical', assignee: 'u-liam', reporter: 'u-sarah', start: -12, due: -1, hours: 14, labels: ['Backend', 'Notifications'] },
    { id: 't-12', p: 'p-mobile', code: 'TN-204', title: 'Build offline transaction cache queue', desc: 'Persist read-only statement history when device loses connectivity.', status: 'In Progress', priority: 'High', assignee: 'u-olivia', reporter: 'u-sarah', start: -9, due: 3, hours: 16, labels: ['Mobile'] },
    { id: 't-13', p: 'p-mobile', code: 'TN-205', title: 'Spending breakdown donut widget', desc: 'Monthly spending by category with accessible tap targets.', status: 'In Review', priority: 'Medium', assignee: 'u-olivia', reporter: 'u-emily', start: -6, due: 5, hours: 8, labels: ['Mobile', 'Charts'] },
    { id: 't-14', p: 'p-mobile', code: 'TN-206', title: 'Security pen-test remediation notes', desc: 'Patch certificate pinning edge cases on older Android versions.', status: 'To Do', priority: 'Critical', assignee: 'u-david', reporter: 'u-daniel', start: 2, due: 9, hours: 10, labels: ['Security'], deps: ['t-11'] },
    { id: 't-15', p: 'p-mobile', code: 'TN-207', title: 'TestFlight & beta QA cycle', desc: 'Collect device crash reports across 8 target screen sizes.', status: 'To Do', priority: 'High', assignee: 'u-james', reporter: 'u-sarah', start: 10, due: 20, hours: 14, labels: ['QA', 'Beta'], deps: ['t-12'] },
    { id: 't-16', p: 'p-mobile', code: 'TN-208', title: 'App store release notes & visuals', desc: 'Draft concise changelog and localized preview screenshots.', status: 'To Do', priority: 'Low', assignee: 'u-mia', reporter: 'u-sarah', start: 18, due: 26, hours: 6, labels: ['Content'] },

    // TN-03 Enterprise Analytics Suite (8)
    { id: 't-17', p: 'p-analytics', code: 'TN-301', title: 'Gather executive KPI requirements', desc: 'Align metrics definitions across finance, operations, and product leads.', status: 'Completed', priority: 'High', assignee: 'u-sophia', reporter: 'u-daniel', start: -23, due: -17, hours: 10, labels: ['Analysis'] },
    { id: 't-18', p: 'p-analytics', code: 'TN-302', title: 'Design warehouse aggregation schema', desc: 'Create nightly rollup collections for fast monthly chart queries.', status: 'Completed', priority: 'High', assignee: 'u-liam', reporter: 'u-daniel', start: -17, due: -10, hours: 12, labels: ['Database'] },
    { id: 't-19', p: 'p-analytics', code: 'TN-303', title: 'Build CSV & PDF scheduled export API', desc: 'Stream multi-thousand row exports without blocking Express workers.', status: 'In Progress', priority: 'High', assignee: 'u-david', reporter: 'u-daniel', start: -8, due: 1, hours: 14, labels: ['Backend'] },
    { id: 't-20', p: 'p-analytics', code: 'TN-304', title: 'Interactive date range comparison bar', desc: 'Compare current quarter against previous period across all widgets.', status: 'In Review', priority: 'Medium', assignee: 'u-chloe', reporter: 'u-daniel', start: -7, due: 3, hours: 10, labels: ['Frontend', 'Charts'] },
    { id: 't-21', p: 'p-analytics', code: 'TN-305', title: 'Role-scoped report visibility rules', desc: 'Ensure managers only inspect metrics belonging to their organization.', status: 'In Progress', priority: 'Critical', assignee: 'u-david', reporter: 'u-alex', start: -4, due: 2, hours: 8, labels: ['Security', 'RBAC'] },
    { id: 't-22', p: 'p-analytics', code: 'TN-306', title: 'Reconcile revenue chart rounding rules', desc: 'Standardize currency and percentage precision across exports and UI.', status: 'To Do', priority: 'Medium', assignee: 'u-sophia', reporter: 'u-daniel', start: 3, due: 8, hours: 6, labels: ['Analysis', 'QA'] },
    { id: 't-23', p: 'p-analytics', code: 'TN-307', title: 'Load test analytics endpoints at 500 RPS', desc: 'Benchmark concurrent dashboard requests and verify memory ceilings.', status: 'To Do', priority: 'High', assignee: 'u-noah', reporter: 'u-daniel', start: 6, due: 11, hours: 8, labels: ['Performance'], deps: ['t-19'] },
    { id: 't-24', p: 'p-analytics', code: 'TN-308', title: 'Customer analytics playbook guide', desc: 'Write walkthrough docs covering filters, exports, and custom metrics.', status: 'To Do', priority: 'Low', assignee: 'u-mia', reporter: 'u-daniel', start: 9, due: 14, hours: 6, labels: ['Docs'] },

    // TN-04 Customer Onboarding Portal (8)
    { id: 't-25', p: 'p-onboarding', code: 'TN-401', title: 'Map friction points in trial signup', desc: 'Analyze last 90 days of onboarding tickets and drop-off metrics.', status: 'Completed', priority: 'Medium', assignee: 'u-sophia', reporter: 'u-sarah', start: -15, due: -10, hours: 8, labels: ['Research'] },
    { id: 't-26', p: 'p-onboarding', code: 'TN-402', title: 'Multi-step setup wizard wireframes', desc: 'Simplify initial org configuration into 3 guided steps.', status: 'Completed', priority: 'Medium', assignee: 'u-emily', reporter: 'u-sarah', start: -11, due: -5, hours: 10, labels: ['Design'] },
    { id: 't-27', p: 'p-onboarding', code: 'TN-403', title: 'Implement team CSV bulk invite parser', desc: 'Validate email lists, preview role mappings, and skip duplicates.', status: 'In Progress', priority: 'Medium', assignee: 'u-chloe', reporter: 'u-sarah', start: -4, due: 7, hours: 12, labels: ['Frontend'] },
    { id: 't-28', p: 'p-onboarding', code: 'TN-404', title: 'Welcome email sequence copywriting', desc: 'Draft 4 helpful onboarding emails tied to milestone completion.', status: 'In Review', priority: 'Low', assignee: 'u-mia', reporter: 'u-sarah', start: -3, due: 4, hours: 6, labels: ['Content'] },
    { id: 't-29', p: 'p-onboarding', code: 'TN-405', title: 'SAML SSO metadata verification helper', desc: 'Provide readable validation errors when admins upload XML configs.', status: 'To Do', priority: 'High', assignee: 'u-liam', reporter: 'u-sarah', start: 5, due: 14, hours: 12, labels: ['Auth', 'Backend'] },
    { id: 't-30', p: 'p-onboarding', code: 'TN-406', title: 'First-project starter template chooser', desc: 'Embed reusable templates right inside step 3 of onboarding.', status: 'To Do', priority: 'Medium', assignee: 'u-chloe', reporter: 'u-sarah', start: 8, due: 16, hours: 8, labels: ['Frontend'] },
    { id: 't-31', p: 'p-onboarding', code: 'TN-407', title: 'Usability test with 5 new pilot admins', desc: 'Measure time-to-first-project and note confusing form labels.', status: 'To Do', priority: 'Medium', assignee: 'u-emily', reporter: 'u-sarah', start: 15, due: 20, hours: 8, labels: ['Research'] },
    { id: 't-32', p: 'p-onboarding', code: 'TN-408', title: 'Launch announcement & help center updates', desc: 'Publish FAQ screenshots and notify customer success team.', status: 'To Do', priority: 'Low', assignee: 'u-mia', reporter: 'u-sarah', start: 19, due: 22, hours: 4, labels: ['Docs'] },

    // TN-05 Security Compliance Audit (8)
    { id: 't-33', p: 'p-security', code: 'TN-501', title: 'Inventory production API access controls', desc: 'Verify every mutating route enforces auth and org-level scoping.', status: 'Completed', priority: 'Critical', assignee: 'u-daniel', reporter: 'u-alex', start: -19, due: -12, hours: 10, labels: ['Security', 'Audit'] },
    { id: 't-34', p: 'p-security', code: 'TN-502', title: 'Rotate staging & CI environment secrets', desc: 'Replace legacy keys and confirm zero credentials exist in git history.', status: 'Completed', priority: 'Critical', assignee: 'u-noah', reporter: 'u-daniel', start: -14, due: -8, hours: 6, labels: ['DevOps', 'Security'] },
    { id: 't-35', p: 'p-security', code: 'TN-503', title: 'Enforce strict rate limiting on auth routes', desc: 'Block credential stuffing bursts while preserving normal UX.', status: 'In Progress', priority: 'Critical', assignee: 'u-david', reporter: 'u-daniel', start: -7, due: -3, hours: 8, labels: ['Security', 'Backend'] },
    { id: 't-36', p: 'p-security', code: 'TN-504', title: 'Audit file upload MIME & path confinement', desc: 'Ensure uploaded attachments stay strictly inside allowed directories.', status: 'In Review', priority: 'High', assignee: 'u-liam', reporter: 'u-daniel', start: -5, due: 1, hours: 8, labels: ['Security'] },
    { id: 't-37', p: 'p-security', code: 'TN-505', title: 'Configure immutable backup retention policy', desc: 'Automate daily encrypted snapshots with 30-day recovery tests.', status: 'In Progress', priority: 'High', assignee: 'u-noah', reporter: 'u-daniel', start: -3, due: 4, hours: 10, labels: ['DevOps'] },
    { id: 't-38', p: 'p-security', code: 'TN-506', title: 'Document incident response runbook', desc: 'Define severity tiers, pager escalation, and customer notification SLAs.', status: 'To Do', priority: 'High', assignee: 'u-david', reporter: 'u-alex', start: 2, due: 6, hours: 6, labels: ['Compliance'] },
    { id: 't-39', p: 'p-security', code: 'TN-507', title: 'Verify RBAC negative test cases', desc: 'Confirm Team Members cannot delete orgs or elevate user roles.', status: 'To Do', priority: 'Critical', assignee: 'u-james', reporter: 'u-daniel', start: 3, due: 8, hours: 10, labels: ['QA', 'RBAC'], deps: ['t-35'] },
    { id: 't-40', p: 'p-security', code: 'TN-508', title: 'Compile external auditor evidence package', desc: 'Bundle logs, policies, and signed reviews for SOC 2 submission.', status: 'To Do', priority: 'Critical', assignee: 'u-daniel', reporter: 'u-alex', start: 7, due: 9, hours: 8, labels: ['Audit'], deps: ['t-39'] },

    // TN-06 Internal Knowledge Hub (8 - Completed)
    { id: 't-41', p: 'p-knowledge', code: 'TN-601', title: 'Define documentation taxonomy & tags', desc: 'Group guides into Engineering, Design, Operations, and Onboarding.', status: 'Completed', priority: 'Medium', assignee: 'u-sophia', reporter: 'u-daniel', start: -72, due: -64, hours: 6, labels: ['Planning'] },
    { id: 't-42', p: 'p-knowledge', code: 'TN-602', title: 'Migrate legacy wiki markdown articles', desc: 'Convert 48 existing documents into clean structured templates.', status: 'Completed', priority: 'Medium', assignee: 'u-mia', reporter: 'u-daniel', start: -63, due: -50, hours: 16, labels: ['Content'] },
    { id: 't-43', p: 'p-knowledge', code: 'TN-603', title: 'Build instant full-text search index', desc: 'Add keyword highlighting and category filters across articles.', status: 'Completed', priority: 'High', assignee: 'u-chloe', reporter: 'u-daniel', start: -52, due: -41, hours: 12, labels: ['Frontend'] },
    { id: 't-44', p: 'p-knowledge', code: 'TN-604', title: 'Author API integration onboarding guide', desc: 'Step-by-step setup guide for local dev and staging credentials.', status: 'Completed', priority: 'Medium', assignee: 'u-david', reporter: 'u-daniel', start: -45, due: -36, hours: 8, labels: ['Docs'] },
    { id: 't-45', p: 'p-knowledge', code: 'TN-605', title: 'Add contributor review workflow', desc: 'Track last verified date and assigned document owner.', status: 'Completed', priority: 'Low', assignee: 'u-daniel', reporter: 'u-alex', start: -38, due: -30, hours: 6, labels: ['Process'] },
    { id: 't-46', p: 'p-knowledge', code: 'TN-606', title: 'QA broken links & anchor navigation', desc: 'Run automated link checker across all internal docs.', status: 'Completed', priority: 'Low', assignee: 'u-james', reporter: 'u-daniel', start: -32, due: -25, hours: 5, labels: ['QA'] },
    { id: 't-47', p: 'p-knowledge', code: 'TN-607', title: 'Host company-wide walkthrough session', desc: 'Demonstrate search, templates, and ownership rules to all squads.', status: 'Completed', priority: 'Low', assignee: 'u-mia', reporter: 'u-daniel', start: -24, due: -21, hours: 4, labels: ['Training'] },
    { id: 't-48', p: 'p-knowledge', code: 'TN-608', title: 'Archive deprecated confluence space', desc: 'Set read-only banners pointing staff to the new hub.', status: 'Completed', priority: 'Low', assignee: 'u-noah', reporter: 'u-daniel', start: -21, due: -18, hours: 3, labels: ['DevOps'] },

    // TN-07 Q4 Brand Refresh (8 - Completed)
    { id: 't-49', p: 'p-brand', code: 'TN-701', title: 'Brand messaging & voice workshop', desc: 'Refine tagline, tone pillars, and enterprise positioning copy.', status: 'Completed', priority: 'Medium', assignee: 'u-mia', reporter: 'u-sarah', start: -62, due: -55, hours: 8, labels: ['Brand'] },
    { id: 't-50', p: 'p-brand', code: 'TN-702', title: 'Logo lockup & icon grid polish', desc: 'Deliver crisp SVG marks for light, dark, and monochrome surfaces.', status: 'Completed', priority: 'High', assignee: 'u-emily', reporter: 'u-sarah', start: -54, due: -46, hours: 10, labels: ['Design'] },
    { id: 't-51', p: 'p-brand', code: 'TN-703', title: 'Typography & slide deck templates', desc: 'Publish Figma and presentation templates for sales proposals.', status: 'Completed', priority: 'Medium', assignee: 'u-emily', reporter: 'u-sarah', start: -45, due: -36, hours: 10, labels: ['Design'] },
    { id: 't-52', p: 'p-brand', code: 'TN-704', title: 'Refresh public homepage hero & visuals', desc: 'Ship updated hero typography, product previews, and case studies.', status: 'Completed', priority: 'High', assignee: 'u-chloe', reporter: 'u-sarah', start: -35, due: -24, hours: 12, labels: ['Frontend'] },
    { id: 't-53', p: 'p-brand', code: 'TN-705', title: 'Update email signature & social banners', desc: 'Roll out consistent assets across LinkedIn and team emails.', status: 'Completed', priority: 'Low', assignee: 'u-mia', reporter: 'u-sarah', start: -24, due: -18, hours: 4, labels: ['Brand'] },
    { id: 't-54', p: 'p-brand', code: 'TN-706', title: 'Accessibility contrast check on brand kit', desc: 'Confirm every button and caption pairing passes AA contrast.', status: 'Completed', priority: 'Medium', assignee: 'u-james', reporter: 'u-sarah', start: -18, due: -14, hours: 4, labels: ['QA'] },
    { id: 't-55', p: 'p-brand', code: 'TN-707', title: 'Publish public brand asset portal', desc: 'Share downloadable SVGs and usage rules for partners.', status: 'Completed', priority: 'Low', assignee: 'u-sarah', reporter: 'u-alex', start: -14, due: -10, hours: 5, labels: ['Launch'] },
    { id: 't-56', p: 'p-brand', code: 'TN-708', title: 'Executive sign-off & retrospective', desc: 'Log final approvals and archive working design branches.', status: 'Completed', priority: 'Low', assignee: 'u-alex', reporter: 'u-sarah', start: -10, due: -8, hours: 3, labels: ['Review'] },

    // TN-08 Legacy ERP Data Migration (8 - On Hold)
    { id: 't-57', p: 'p-erp', code: 'TN-801', title: 'Profile legacy invoice table anomalies', desc: 'Document duplicate tax codes and null currency entries.', status: 'Completed', priority: 'High', assignee: 'u-sophia', reporter: 'u-daniel', start: -40, due: -31, hours: 10, labels: ['Data'] },
    { id: 't-58', p: 'p-erp', code: 'TN-802', title: 'Design staging ETL mapping spec', desc: 'Map 34 legacy columns to normalized cloud warehouse entities.', status: 'Completed', priority: 'High', assignee: 'u-sophia', reporter: 'u-daniel', start: -30, due: -21, hours: 12, labels: ['Data', 'Architecture'] },
    { id: 't-59', p: 'p-erp', code: 'TN-803', title: 'Build dry-run extraction pipeline', desc: 'Test batch extraction throttled to avoid impacting ERP daytime load.', status: 'In Progress', priority: 'Medium', assignee: 'u-noah', reporter: 'u-daniel', start: -18, due: -4, hours: 14, labels: ['Infrastructure'] },
    { id: 't-60', p: 'p-erp', code: 'TN-804', title: 'Await finance sign-off on archive cutoff', desc: 'Confirm whether records older than 7 years stay in cold storage.', status: 'To Do', priority: 'High', assignee: 'u-david', reporter: 'u-daniel', start: -10, due: 12, hours: 4, labels: ['Governance'] },
    { id: 't-61', p: 'p-erp', code: 'TN-805', title: 'Write reconciliation checksum script', desc: 'Compare invoice totals before and after transformation batches.', status: 'To Do', priority: 'High', assignee: 'u-liam', reporter: 'u-daniel', start: 12, due: 24, hours: 10, labels: ['Backend'], deps: ['t-59'] },
    { id: 't-62', p: 'p-erp', code: 'TN-806', title: 'Prepare rollback snapshot runbook', desc: 'Detail exact restore timing if cutover check fails.', status: 'To Do', priority: 'Medium', assignee: 'u-noah', reporter: 'u-daniel', start: 22, due: 32, hours: 6, labels: ['DevOps'] },
    { id: 't-63', p: 'p-erp', code: 'TN-807', title: 'Sandbox UAT with accounting leads', desc: 'Validate Q1-Q4 ledger reports against legacy exports.', status: 'To Do', priority: 'Medium', assignee: 'u-james', reporter: 'u-daniel', start: 30, due: 40, hours: 12, labels: ['QA'], deps: ['t-61'] },
    { id: 't-64', p: 'p-erp', code: 'TN-808', title: 'Schedule weekend cutover window', desc: 'Coordinate maintenance notice with regional operations leads.', status: 'To Do', priority: 'Low', assignee: 'u-daniel', reporter: 'u-alex', start: 38, due: 45, hours: 4, labels: ['Planning'] },
  ];

  const tasks: Task[] = seedTasks.map((item) => ({
    id: item.id,
    organizationId: ORG_ID,
    projectId: item.p,
    code: item.code,
    title: item.title,
    description: item.desc,
    status: item.status,
    priority: item.priority,
    assigneeId: item.assignee,
    reporterId: item.reporter,
    startDate: isoOffset(item.start),
    dueDate: isoOffset(item.due),
    labels: item.labels,
    subtasks: (item.subtasks || []).map((st, idx) => ({
      id: `${item.id}-st-${idx + 1}`,
      title: st,
      completed: item.status === 'Completed' || (item.status === 'In Review' && idx === 0),
    })),
    dependencyIds: item.deps || [],
    attachments:
      item.id === 't-04'
        ? [
            {
              id: 'att-1',
              taskId: 't-04',
              organizationId: ORG_ID,
              name: 'query-benchmark-summary.pdf',
              url: 'https://technova-demo.example.com/docs/query-benchmark-summary.pdf',
              mimeType: 'application/pdf',
              sizeBytes: 248320,
              uploadedById: 'u-david',
              createdAt: isoOffset(-3),
            },
          ]
        : item.id === 't-02'
          ? [
              {
                id: 'att-2',
                taskId: 't-02',
                organizationId: ORG_ID,
                name: 'nexora-contrast-audit.xlsx',
                url: 'https://technova-demo.example.com/docs/contrast-audit.xlsx',
                mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                sizeBytes: 118400,
                uploadedById: 'u-emily',
                createdAt: isoOffset(-21),
              },
            ]
          : [],
    estimatedHours: item.hours,
    createdAt: isoOffset(item.start - 2),
    updatedAt: isoOffset(Math.min(0, item.start + 3)),
  }));

  const projects = recalculateProjectsProgress(rawProjects, tasks);

  const comments: Comment[] = [
    {
      id: 'c-1',
      organizationId: ORG_ID,
      taskId: 't-04',
      projectId: 'p-cloud',
      authorId: 'u-sarah',
      content: '@David Miller can we prioritize the project aggregation index today? The QA regression ticket depends on it.',
      mentions: ['u-david'],
      createdAt: isoOffset(-1, -4),
    },
    {
      id: 'c-2',
      organizationId: ORG_ID,
      taskId: 't-04',
      projectId: 'p-cloud',
      authorId: 'u-david',
      content: 'Index benchmark is down from 420ms to 58ms on staging. Wrapping up edge-case tests before moving to In Review.',
      mentions: [],
      createdAt: isoOffset(-1, -2),
    },
    {
      id: 'c-3',
      organizationId: ORG_ID,
      taskId: 't-11',
      projectId: 'p-mobile',
      authorId: 'u-olivia',
      content: 'Confirmed payload schema matches iOS push handler. Waiting on staging webhook retry verification.',
      mentions: [],
      createdAt: isoOffset(0, -6),
    },
    {
      id: 'c-4',
      organizationId: ORG_ID,
      taskId: 't-35',
      projectId: 'p-security',
      authorId: 'u-daniel',
      content: 'Auditor requested the sliding-window config documented before Friday review.',
      mentions: ['u-david'],
      createdAt: isoOffset(0, -3),
    },
    {
      id: 'c-5',
      organizationId: ORG_ID,
      projectId: 'p-cloud',
      authorId: 'u-alex',
      content: 'Strong velocity on the redesign shell this sprint. Let us protect time for accessibility verification next week.',
      mentions: [],
      createdAt: isoOffset(-2, -1),
    },
  ];

  const notifications: NotificationItem[] = [
    {
      id: 'n-1',
      organizationId: ORG_ID,
      userId: 'u-alex',
      type: 'risk_alert',
      title: 'Overdue high-priority task',
      message: 'TN-104 (Optimize dashboard API query caching) is 2 days overdue and blocking QA.',
      link: '/tasks',
      read: false,
      createdAt: isoOffset(0, -2),
    },
    {
      id: 'n-2',
      organizationId: ORG_ID,
      userId: 'u-alex',
      type: 'comment',
      title: 'New comment on TN-104',
      message: 'David Miller shared updated staging query benchmarks (420ms → 58ms).',
      link: '/tasks',
      read: false,
      createdAt: isoOffset(0, -5),
    },
    {
      id: 'n-3',
      organizationId: ORG_ID,
      userId: 'u-alex',
      type: 'deadline_changed',
      title: 'Compliance deadline approaching',
      message: 'Security Compliance Audit (TN-05) is due in 9 days with 3 open critical items.',
      link: '/projects',
      read: false,
      createdAt: isoOffset(-1, -1),
    },
    {
      id: 'n-4',
      organizationId: ORG_ID,
      userId: 'u-alex',
      type: 'task_completed',
      title: 'Task completed',
      message: 'Chloe Martinez moved TN-103 (Responsive sidebar & topbar shell) to Completed.',
      link: '/kanban',
      read: true,
      createdAt: isoOffset(-2, -3),
    },
    {
      id: 'n-5',
      organizationId: ORG_ID,
      userId: 'u-alex',
      type: 'project_updated',
      title: 'Project paused',
      message: 'Legacy ERP Data Migration (TN-08) moved to On Hold pending finance archive cutoff sign-off.',
      link: '/projects',
      read: true,
      createdAt: isoOffset(-5, -2),
    },
    {
      id: 'n-6',
      organizationId: ORG_ID,
      userId: 'u-alex',
      type: 'member_joined',
      title: 'Member joined TechNova Solutions',
      message: 'Mia Thompson joined as Technical Content Strategist.',
      link: '/team',
      read: true,
      createdAt: isoOffset(-8, -4),
    },
  ];

  const activities: ActivityLog[] = [
    {
      id: 'act-1',
      organizationId: ORG_ID,
      actorId: 'u-david',
      entityType: 'task',
      entityId: 't-04',
      action: 'commented',
      summary: 'Posted benchmark updates on TN-104: Optimize dashboard API query caching',
      createdAt: isoOffset(0, -2),
    },
    {
      id: 'act-2',
      organizationId: ORG_ID,
      actorId: 'u-liam',
      entityType: 'task',
      entityId: 't-36',
      action: 'moved',
      summary: 'Moved TN-504 (File upload MIME & path audit) to In Review',
      createdAt: isoOffset(0, -4),
    },
    {
      id: 'act-3',
      organizationId: ORG_ID,
      actorId: 'u-daniel',
      entityType: 'decision',
      entityId: 'd-2',
      action: 'recorded',
      summary: 'Recorded decision: Pause Legacy ERP cutover until finance sign-off',
      createdAt: isoOffset(-1, -3),
    },
    {
      id: 'act-4',
      organizationId: ORG_ID,
      actorId: 'u-emily',
      entityType: 'task',
      entityId: 't-02',
      action: 'completed',
      summary: 'Completed TN-102: Design token & color contrast spec',
      createdAt: isoOffset(-2, -1),
    },
    {
      id: 'act-5',
      organizationId: ORG_ID,
      actorId: 'u-sarah',
      entityType: 'project',
      entityId: 'p-brand',
      action: 'completed',
      summary: 'Marked Q4 Brand Refresh (TN-07) as Completed',
      createdAt: isoOffset(-8, -2),
    },
    {
      id: 'act-6',
      organizationId: ORG_ID,
      actorId: 'u-noah',
      entityType: 'task',
      entityId: 't-34',
      action: 'completed',
      summary: 'Completed TN-502: Rotate staging & CI environment secrets',
      createdAt: isoOffset(-8, -5),
    },
  ];

  const decisions: Decision[] = [
    {
      id: 'd-1',
      organizationId: ORG_ID,
      projectId: 'p-cloud',
      title: 'Adopt single-level flat borders over nested card shadows',
      problem:
        'Complex project tables and nested modal panels felt visually heavy and caused contrast drift in dark mode.',
      solution:
        'Standardize the Cloud Platform Redesign on 1px neutral hairline borders, calm spacing, and tabular numerals.',
      reasoning:
        'Improves scannability for enterprise users spending 6+ hours per day inside tables and cuts CSS maintenance overhead.',
      decidedById: 'u-emily',
      decidedAt: isoOffset(-18),
      impact: 'High',
      createdAt: isoOffset(-18),
    },
    {
      id: 'd-2',
      organizationId: ORG_ID,
      projectId: 'p-erp',
      title: 'Pause Legacy ERP cutover pending 7-year archive policy',
      problem:
        'Migrating unarchived historical billing records would double ETL verification windows and delay other Q1 priorities.',
      solution:
        'Place TN-08 On Hold until Finance formally approves archiving records older than 7 years in cold storage.',
      reasoning:
        'Protects team capacity for SOC 2 compliance while avoiding wasted data cleansing effort on deprecated records.',
      decidedById: 'u-daniel',
      decidedAt: isoOffset(-5),
      impact: 'High',
      createdAt: isoOffset(-5),
    },
    {
      id: 'd-3',
      organizationId: ORG_ID,
      projectId: 'p-mobile',
      title: 'Use idempotent webhook keys for instant transfer alerts',
      problem:
        'Mobile network retries occasionally triggered duplicate push alerts during staging load simulations.',
      solution:
        'Require a server-generated event ID checked before dispatching notifications or updating client feeds.',
      reasoning:
        'Guarantees financial alerts are delivered exactly once even across reconnects and flaky mobile connections.',
      decidedById: 'u-liam',
      decidedAt: isoOffset(-11),
      impact: 'Medium',
      createdAt: isoOffset(-11),
    },
    {
      id: 'd-4',
      organizationId: ORG_ID,
      projectId: 'p-security',
      title: 'Keep JWT sessions in memory with short-lived refresh windows',
      problem:
        'Storing bearer tokens in browser localStorage widens the blast radius of any future client-side script injection.',
      solution:
        'Hold session tokens in React application memory and enforce server-side RBAC on every Express endpoint.',
      reasoning:
        'Strengthens SOC 2 readiness with minimal impact on user experience.',
      decidedById: 'u-alex',
      decidedAt: isoOffset(-14),
      impact: 'High',
      createdAt: isoOffset(-14),
    },
    {
      id: 'd-5',
      organizationId: ORG_ID,
      projectId: 'p-analytics',
      title: 'Pre-aggregate monthly metrics nightly instead of live scans',
      problem:
        'Real-time aggregation across raw event tables exceeded 1.8s on multi-year date ranges.',
      solution:
        'Run nightly rollup summaries per organization while keeping current-day stats computed live.',
      reasoning:
        'Delivers sub-100ms chart loads while preserving fresh daily visibility for managers.',
      decidedById: 'u-david',
      decidedAt: isoOffset(-9),
      impact: 'Medium',
      createdAt: isoOffset(-9),
    },
  ];

  return {
    organization,
    members,
    projects,
    tasks,
    comments,
    notifications,
    activities,
    decisions,
    templates: DEFAULT_PROJECT_TEMPLATES,
    invitations: [
      {
        id: 'inv-1',
        organizationId: ORG_ID,
        email: 'rachel.green@technova.example.com',
        role: 'Team Member',
        invitedById: 'u-alex',
        status: 'Pending',
        createdAt: isoOffset(-2),
      },
    ],
  };
}
