import React, { useState, useEffect, useRef } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.js';
import { LogoProvider } from './context/LogoContext.js';
import { ThemeProvider, useTheme } from './context/ThemeContext.js';
import { VendorKpiProvider, VendorKpiSubView, useVendorKpi } from './context/VendorKpiContext.js';
import { LogoModal } from './components/common/LogoModal.js';
import { LoginPage } from './pages/LoginPage.js';
import { DashboardPage } from './pages/DashboardPage.js';
import { OpenStatusPage } from './pages/OpenStatusPage.js';
import { CloseStatusPage } from './pages/CloseStatusPage.js';
import { AllReportsPage } from './pages/AllReportsPage.js';
import { CreateTicketPage } from './pages/CreateTicketPage.js';
import { TicketDetailPage } from './pages/TicketDetailPage.js';
import { MasterDataPage } from './pages/MasterDataPage.js';
import { UserManagementPage } from './pages/UserManagementPage.js';
import { AuditLogPage } from './pages/AuditLogPage.js';
import { PartDashboardPage } from './pages/PartDashboardPage.js';
import { CreatePartReplacementPage } from './pages/CreatePartReplacementPage.js';
import { PartReportsListPage } from './pages/PartReportsListPage.js';
import { PartReplacementDetailPage } from './pages/PartReplacementDetailPage.js';
import { PartSummaryPage } from './pages/PartSummaryPage.js';
import { UnitSummaryPage } from './pages/UnitSummaryPage.js';
import { CategoryDashboardPage } from './pages/CategoryDashboardPage.js';
import { BreakdownFocusPage } from './pages/BreakdownFocusPage.js';
import { BreakdownCalendarPage } from './pages/BreakdownCalendarPage.js';
import { VendorKpiPage } from './pages/VendorKpiPage.js';
import { AllReportCategoryPage, CategoryFilterTab } from './pages/AllReportCategoryPage.js';
import { PmDashboardPage } from './pages/PmDashboardPage.js';
import { PmSchedulePage } from './pages/PmSchedulePage.js';
import { CreatePmReportPage } from './pages/CreatePmReportPage.js';
import { PmReportsListPage } from './pages/PmReportsListPage.js';
import { PmDetailPage } from './pages/PmDetailPage.js';
import { Sidebar } from './components/layout/Sidebar.js';
import { Header } from './components/layout/Header.js';
import { ExportModal } from './components/common/ExportModal.js';
import { PartExportModal } from './components/parts/PartExportModal.js';
import { CategoryExportModal } from './components/category/CategoryExportModal.js';
import { PmExportModal } from './components/pm/PmExportModal.js';
import { EntryNotificationModal } from './components/common/EntryNotificationModal.js';
import { AutoLogoutManager } from './components/common/AutoLogoutManager.js';
import { apiRequest } from './services/api.js';
import { AppModule } from './types/index.js';
import { MotionConfig, motion } from 'motion/react';
import { ElevatorLoader, SPRING_SNAPPY } from './components/common/PlayfulMotion.js';
import { SuccessSoundToast } from './components/common/SuccessSoundToast.js';
import { HandOverModal } from './components/tickets/HandOverModal.js';
import { CustomCursorOverlay } from './components/common/CustomCursorOverlay.js';
import { ZzzPageShutter } from './components/common/ZzzPageShutter.js';
import { ZzzCommandPalette } from './components/common/ZzzCommandPalette.js';
import { playUiSound } from './utils/soundEffects.js';

function MainApp() {
  const { user, loading } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { data: vendorKpiData } = useVendorKpi();
  const [activeModule, setActiveModule] = useState<AppModule>('call-center');
  const [currentView, setCurrentView] = useState<string>('dashboard');
  const [ticketOriginView, setTicketOriginView] = useState<string>('open-status');
  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);
  const [selectedPartReportId, setSelectedPartReportId] = useState<number | null>(null);
  const [editingPartReportId, setEditingPartReportId] = useState<number | null>(null);
  const [partOriginView, setPartOriginView] = useState<string>('part-all');
  const [selectedPmReportId, setSelectedPmReportId] = useState<number | null>(null);
  const [editingPmReportId, setEditingPmReportId] = useState<number | null>(null);
  const [prefillPmUnit, setPrefillPmUnit] = useState<{
    unitId: number;
    unitType: 'Eskalator' | 'Elevator';
  } | null>(null);
  const [pmOriginView, setPmOriginView] = useState<string>('pm-all');
  const [pmAllInitialStatus, setPmAllInitialStatus] = useState<string>('');
  const [openTicketCount, setOpenTicketCount] = useState<number>(0);
  const [pendingApprovalCount, setPendingApprovalCount] = useState<number>(0);
  const [pendingCategorizationCount, setPendingCategorizationCount] = useState<number>(0);
  const [pendingPmApprovalCount, setPendingPmApprovalCount] = useState<number>(0);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showPartExportModal, setShowPartExportModal] = useState(false);
  const [showCategoryExportModal, setShowCategoryExportModal] = useState(false);
  const [showPmExportModal, setShowPmExportModal] = useState(false);
  const [categoryAllInitialTab, setCategoryAllInitialTab] = useState<CategoryFilterTab>('all');
  const [breakdownInitialUnitType, setBreakdownInitialUnitType] = useState<'ALL' | 'Elevator' | 'Eskalator'>('ALL');
  const [showEntryNotification, setShowEntryNotification] = useState(false);
  const [showHandOverModal, setShowHandOverModal] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const entryPopupShownForUserRef = useRef<number | null>(null);

  // Global Ctrl+K / Cmd+K shortcut for ZZZ Quick Command Palette
  useEffect(() => {
    if (!user) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCommandPalette((prev) => {
          const next = !prev;
          if (next) playUiSound('palette');
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [user]);

  const fetchBadgeCounts = async () => {
    try {
      const openRes = await apiRequest<{ success: boolean; data: any[]; pagination: any }>('/tickets?status=OPEN&limit=1');
      if (openRes.success && openRes.pagination) {
        setOpenTicketCount(openRes.pagination.total);
      }
      if (user?.role === 'Admin' || user?.role === 'Coordinator') {
        const pendingRes = await apiRequest<{ success: boolean; data: any[]; pagination: any }>('/tickets?status=CLOSE&approval_status=Pending Approval&limit=1');
        if (pendingRes.success && pendingRes.pagination) {
          setPendingApprovalCount(pendingRes.pagination.total);
        }
        const uncategorizedRes = await apiRequest<{ success: boolean; data: any[]; pagination: any }>('/tickets?status=CLOSE&approval_status=Approved&coordinator_category=uncategorized&limit=1');
        if (uncategorizedRes.success && uncategorizedRes.pagination) {
          setPendingCategorizationCount(uncategorizedRes.pagination.total);
        }
        const pendingPmRes = await apiRequest<{ success: boolean; data: any[]; pagination: any }>('/pm?approval_status=Pending%20Approval&limit=1');
        if (pendingPmRes.success && pendingPmRes.pagination) {
          setPendingPmApprovalCount(pendingPmRes.pagination.total);
        }
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (user) {
      fetchBadgeCounts();
      if (entryPopupShownForUserRef.current !== user.id) {
        entryPopupShownForUserRef.current = user.id;
        setShowEntryNotification(true);
      }
    } else {
      entryPopupShownForUserRef.current = null;
      setShowEntryNotification(false);
    }
  }, [user]);

  if (loading) {
    return (
      <div className="min-h-screen zzz-dot-canvas flex items-center justify-center">
        <ElevatorLoader label="Loading Vertical Transportation System" />
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  const handleSwitchModule = (mod: AppModule) => {
    setActiveModule(mod);
    setEditingPartReportId(null);
    setEditingPmReportId(null);
    setPrefillPmUnit(null);
    if (mod === 'part-replacement') {
      setCurrentView('part-dashboard');
    } else if (mod === 'report-category') {
      setCurrentView('cat-dashboard');
    } else if (mod === 'preventive-maintenance') {
      setCurrentView('pm-dashboard');
    } else if (mod === 'vendor-kpi') {
      setCurrentView('vendor-kpi-overview');
    } else {
      setCurrentView('dashboard');
    }
    setMobileSidebarOpen(false);
  };

  const navigateTo = (view: string, ticketId?: number, origin?: string) => {
    if (view.startsWith('part-')) {
      setActiveModule('part-replacement');
    } else if (view.startsWith('cat-')) {
      setActiveModule('report-category');
    } else if (view.startsWith('pm-')) {
      setActiveModule('preventive-maintenance');
    } else if (view.startsWith('vendor-kpi-')) {
      setActiveModule('vendor-kpi');
    } else if (view === 'ticket-detail') {
      const effectiveOrigin = origin || (currentView !== 'ticket-detail' ? currentView : ticketOriginView);
      if (effectiveOrigin && effectiveOrigin.startsWith('cat-')) {
        setActiveModule('report-category');
      } else if (effectiveOrigin && effectiveOrigin.startsWith('vendor-kpi-')) {
        setActiveModule('vendor-kpi');
      } else {
        setActiveModule('call-center');
      }
    } else if (
      ['dashboard', 'open-status', 'close-status', 'all-reports', 'create-ticket'].includes(view)
    ) {
      setActiveModule('call-center');
    }

    if (view === 'part-create') {
      setEditingPartReportId(null);
    }
    if (view === 'pm-create') {
      setEditingPmReportId(null);
      setPrefillPmUnit(null);
    }
    if (view === 'pm-all') {
      setPmAllInitialStatus('');
    }

    if (ticketId !== undefined) {
      setSelectedTicketId(ticketId);
      if (origin) {
        setTicketOriginView(origin);
      } else if (currentView !== 'ticket-detail') {
        setTicketOriginView(currentView);
      }
    }
    setCurrentView(view);
    setMobileSidebarOpen(false);
  };

  const navigateToCategoryAll = (initialTab: CategoryFilterTab = 'all') => {
    setCategoryAllInitialTab(initialTab);
    navigateTo('cat-all');
  };

  const navigateToBreakdownFocus = (unitType: 'ALL' | 'Elevator' | 'Eskalator' = 'ALL') => {
    setBreakdownInitialUnitType(unitType);
    navigateTo('cat-breakdown');
  };

  const openPartDetail = (reportId: number, origin?: string) => {
    setActiveModule('part-replacement');
    setSelectedPartReportId(reportId);
    setPartOriginView(origin || (currentView !== 'part-detail' ? currentView : 'part-all'));
    setCurrentView('part-detail');
    setMobileSidebarOpen(false);
  };

  const openPartEdit = (reportId: number) => {
    setActiveModule('part-replacement');
    setEditingPartReportId(reportId);
    setCurrentView('part-create');
    setMobileSidebarOpen(false);
  };

  const openCallCenterTicketFromPart = (ticketId: number) => {
    setActiveModule('call-center');
    setSelectedTicketId(ticketId);
    setTicketOriginView('all-reports');
    setCurrentView('ticket-detail');
    setMobileSidebarOpen(false);
  };

  const openPmDetail = (reportId: number, origin?: string) => {
    setActiveModule('preventive-maintenance');
    setSelectedPmReportId(reportId);
    setPmOriginView(origin || (currentView !== 'pm-detail' ? currentView : 'pm-all'));
    setCurrentView('pm-detail');
    setMobileSidebarOpen(false);
  };

  const openPmEdit = (reportId: number) => {
    setActiveModule('preventive-maintenance');
    setEditingPmReportId(reportId);
    setPrefillPmUnit(null);
    setCurrentView('pm-create');
    setMobileSidebarOpen(false);
  };

  const quickCreatePmForUnit = (unitId: number, unitType: 'Eskalator' | 'Elevator') => {
    setActiveModule('preventive-maintenance');
    setEditingPmReportId(null);
    setPrefillPmUnit({ unitId, unitType });
    setCurrentView('pm-create');
    setMobileSidebarOpen(false);
  };

  const navigateToPmAll = (initialStatus = '') => {
    setActiveModule('preventive-maintenance');
    setPmAllInitialStatus(initialStatus);
    setCurrentView('pm-all');
    setMobileSidebarOpen(false);
  };

  const getViewTitle = () => {
    switch (currentView) {
      case 'dashboard':
        return 'Call Center Monitoring Dashboard';
      case 'open-status':
        return 'Active Reports';
      case 'close-status':
        return 'Completed Reports';
      case 'all-reports':
        return 'All Recorded Reports';
      case 'create-ticket':
        return 'Create Maintenance Report';
      case 'ticket-detail':
        return 'Ticket Maintenance Details';
      case 'part-dashboard':
        return 'Part Replacement Dashboard';
      case 'part-create':
        return editingPartReportId ? 'Edit Part Replacement' : 'Add Part Replacement';
      case 'part-all':
        return 'All Part Replacement Reports';
      case 'part-summary':
        return 'Part Replacement Summary';
      case 'part-unit-summary':
        return 'Unit Replacement Summary';
      case 'part-detail':
        return 'Part Replacement Details';
      case 'cat-dashboard':
        return 'Report Category Dashboard';
      case 'cat-breakdown':
        return 'Breakdown Focus Analytics';
      case 'cat-calendar':
        return 'Breakdown Calendar';
      case 'vendor-kpi-overview':
        return 'KPI Overview';
      case 'vendor-kpi-scorecard':
        return 'Vendor Scorecard & Analytics';
      case 'vendor-kpi-calendar':
        return 'KPI Compliance Calendar';
      case 'vendor-kpi-penalties':
        return 'Penalties & Corrective Actions';
      case 'vendor-kpi-config':
        return 'KPI Input & Contract Config';
      case 'cat-all':
        return 'All Report Category';
      case 'pm-dashboard':
        return 'Preventive Maintenance Dashboard';
      case 'pm-schedule':
        return 'PM Schedule & Compliance';
      case 'pm-create':
        return editingPmReportId ? 'Edit PM Report' : 'Create PM Report';
      case 'pm-all':
        return 'All PM Reports';
      case 'pm-detail':
        return 'Preventive Maintenance Details';
      case 'master-data':
        return 'Master Data & Assets';
      case 'user-management':
        return 'User Management & Permissions';
      case 'audit-logs':
        return 'Audit Trail & Activity Logs';
      default:
        return 'Vertical Transportation Management';
    }
  };

  const handleGlobalExport = () => {
    if (activeModule === 'part-replacement') {
      setShowPartExportModal(true);
    } else if (activeModule === 'report-category') {
      setShowCategoryExportModal(true);
    } else if (activeModule === 'preventive-maintenance') {
      setShowPmExportModal(true);
    } else {
      setShowExportModal(true);
    }
  };

  const handleGlobalRefresh = () => {
    fetchBadgeCounts();
    setRefreshTick((t) => t + 1);
  };

  return (
    <div className="min-h-screen flex zzz-dot-canvas">
      {/* Sidebar Navigation */}
      <Sidebar
        activeModule={activeModule}
        onSwitchModule={handleSwitchModule}
        currentView={currentView}
        onNavigate={(view) => navigateTo(view)}
        openTicketCount={openTicketCount}
        pendingApprovalCount={pendingApprovalCount}
        pendingCategorizationCount={pendingCategorizationCount}
        pendingPmApprovalCount={pendingPmApprovalCount}
        openVendorKpiActionsCount={vendorKpiData?.executiveSummary.openCorrectiveActions || 0}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col min-h-screen min-w-0 w-full overflow-x-hidden transition-all duration-200 ${
          sidebarCollapsed ? 'lg:pl-[76px]' : 'lg:pl-[252px]'
        }`}
      >
        <Header
          title={getViewTitle()}
          activeModule={activeModule}
          onOpenMobile={() => setMobileSidebarOpen(true)}
          onRefresh={handleGlobalRefresh}
          onExport={activeModule === 'vendor-kpi' ? undefined : handleGlobalExport}
          onOpenInbox={() => setShowEntryNotification(true)}
          onOpenHandOver={() => setShowHandOverModal(true)}
          onOpenCommandPalette={() => {
            playUiSound('palette');
            setShowCommandPalette(true);
          }}
          openTicketCount={openTicketCount}
          pendingApprovalCount={pendingApprovalCount}
          pendingPmApprovalCount={pendingPmApprovalCount}
          pendingCategorizationCount={pendingCategorizationCount}
          inboxBadgeCount={
            activeModule === 'report-category'
              ? pendingCategorizationCount
              : activeModule === 'preventive-maintenance'
              ? pendingPmApprovalCount
              : activeModule === 'call-center'
              ? openTicketCount
              : 0
          }
        />

        <main className="flex-1 p-3 sm:p-5 md:p-6 max-w-7xl w-full mx-auto min-w-0">
          <motion.div
            key={`${activeModule}-${currentView}-${selectedTicketId ?? ''}-${selectedPartReportId ?? ''}-${selectedPmReportId ?? ''}`}
            initial={{ opacity: 0, y: 14, scale: 0.992 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={SPRING_SNAPPY}
            className="vt-page-stage"
          >
          {/* Call Center Module Views */}
          {currentView === 'dashboard' && (
            <DashboardPage
              key={`cc-dash-${refreshTick}`}
              onNavigateToOpen={() => navigateTo('open-status')}
              onNavigateToClose={() => navigateTo('close-status')}
              onNavigateToAll={() => navigateTo('all-reports')}
              onNavigateToCreate={() => navigateTo('create-ticket')}
              onSelectTicket={(id) => navigateTo('ticket-detail', id, 'dashboard')}
            />
          )}

          {currentView === 'open-status' && (
            <OpenStatusPage
              key={`cc-open-${refreshTick}`}
              onSelectTicket={(id) => navigateTo('ticket-detail', id, 'open-status')}
              onRefreshBadge={fetchBadgeCounts}
            />
          )}

          {currentView === 'close-status' && (
            <CloseStatusPage
              key={`cc-close-${refreshTick}`}
              onSelectTicket={(id) => navigateTo('ticket-detail', id, 'close-status')}
              onRefreshBadge={fetchBadgeCounts}
            />
          )}

          {currentView === 'all-reports' && (
            <AllReportsPage
              key={`cc-all-${refreshTick}`}
              onSelectTicket={(id) => navigateTo('ticket-detail', id, 'all-reports')}
            />
          )}

          {currentView === 'create-ticket' && user.role !== 'Vendor' && (
            <CreateTicketPage
              onSuccess={(newId) => {
                fetchBadgeCounts();
                navigateTo('ticket-detail', newId, 'open-status');
              }}
              onCancel={() => navigateTo('open-status')}
            />
          )}

          {currentView === 'ticket-detail' && selectedTicketId && (
            <TicketDetailPage
              ticketId={selectedTicketId}
              onBack={() => navigateTo(ticketOriginView || 'open-status')}
              onRefreshBadge={fetchBadgeCounts}
            />
          )}

          {/* Part Replacement Module Views */}
          {currentView === 'part-dashboard' && (
            <PartDashboardPage
              key={`part-dash-${refreshTick}`}
              onNavigateToCreate={() => navigateTo('part-create')}
              onNavigateToAll={() => navigateTo('part-all')}
              onSelectReport={(id) => openPartDetail(id, 'part-dashboard')}
              onOpenCallCenterTicket={openCallCenterTicketFromPart}
            />
          )}

          {currentView === 'part-create' && user.role !== 'Vendor' && (
            <CreatePartReplacementPage
              editingId={editingPartReportId}
              onSuccess={(reportId) => {
                setEditingPartReportId(null);
                fetchBadgeCounts();
                openPartDetail(reportId, 'part-all');
              }}
              onCancel={() => {
                setEditingPartReportId(null);
                navigateTo('part-dashboard');
              }}
            />
          )}

          {currentView === 'part-all' && (
            <PartReportsListPage
              key={`part-all-${refreshTick}`}
              onSelectReport={(id) => openPartDetail(id, 'part-all')}
              onNavigateToCreate={() => navigateTo('part-create')}
              onOpenCallCenterTicket={openCallCenterTicketFromPart}
            />
          )}

          {currentView === 'part-summary' && (
            <PartSummaryPage key={`part-summary-${refreshTick}`} />
          )}

          {currentView === 'part-unit-summary' && (
            <UnitSummaryPage key={`part-unit-summary-${refreshTick}`} />
          )}

          {currentView === 'part-detail' && selectedPartReportId && (
            <PartReplacementDetailPage
              reportId={selectedPartReportId}
              onBack={() => navigateTo(partOriginView || 'part-all')}
              onEdit={openPartEdit}
              onOpenCallCenterTicket={openCallCenterTicketFromPart}
              onRefreshBadge={fetchBadgeCounts}
            />
          )}

          {/* Report Category Module Views */}
          {currentView === 'cat-dashboard' && (
            <CategoryDashboardPage
              key={`cat-dash-${refreshTick}`}
              onNavigateToBreakdown={(unitType) => navigateToBreakdownFocus(unitType || 'ALL')}
              onNavigateToAll={(cat) => navigateToCategoryAll(cat || 'all')}
              onSelectTicket={(id) => navigateTo('ticket-detail', id, 'cat-dashboard')}
            />
          )}

          {currentView === 'cat-breakdown' && (
            <BreakdownFocusPage
              key={`cat-break-${refreshTick}`}
              initialUnitType={breakdownInitialUnitType}
              onSelectTicket={(id) => navigateTo('ticket-detail', id, 'cat-breakdown')}
            />
          )}

          {currentView === 'cat-calendar' && (
            <BreakdownCalendarPage
              key={`cat-cal-${refreshTick}`}
              onSelectTicket={(id) => navigateTo('ticket-detail', id, 'cat-calendar')}
            />
          )}

          {currentView === 'cat-all' && (
            <AllReportCategoryPage
              key={`cat-all-${refreshTick}`}
              initialCategory={categoryAllInitialTab}
              onSelectTicket={(id) => navigateTo('ticket-detail', id, 'cat-all')}
            />
          )}

          {/* Vendor KPI & Performance Dedicated Module Views */}
          {currentView.startsWith('vendor-kpi-') && (
            <VendorKpiPage
              subView={
                (
                  [
                    'vendor-kpi-overview',
                    'vendor-kpi-scorecard',
                    'vendor-kpi-calendar',
                    'vendor-kpi-penalties',
                    'vendor-kpi-config'
                  ].includes(currentView)
                    ? currentView
                    : 'vendor-kpi-overview'
                ) as VendorKpiSubView
              }
              onNavigateSubView={(view) => navigateTo(view)}
              onSelectTicket={(id) => navigateTo('ticket-detail', id, currentView)}
              refreshTick={refreshTick}
            />
          )}

          {/* Preventive Maintenance Module Views */}
          {currentView === 'pm-dashboard' && (
            <PmDashboardPage
              key={`pm-dash-${refreshTick}`}
              onNavigateToCreate={() => navigateTo('pm-create')}
              onQuickCreateForUnit={quickCreatePmForUnit}
              onNavigateToAll={(status) => navigateToPmAll(status || '')}
              onSelectReport={(id) => openPmDetail(id, 'pm-dashboard')}
            />
          )}

          {currentView === 'pm-schedule' && (
            <PmSchedulePage
              key={`pm-sched-${refreshTick}`}
              onQuickCreateForUnit={quickCreatePmForUnit}
              onSelectReport={(id) => openPmDetail(id, 'pm-schedule')}
              onNavigateToVendorKpi={() => navigateTo('vendor-kpi-scorecard')}
            />
          )}

          {currentView === 'pm-create' && user.role !== 'Vendor' && (
            <CreatePmReportPage
              editingId={editingPmReportId}
              prefillUnit={prefillPmUnit}
              onOpenExistingReport={(id) => openPmDetail(id, 'pm-all')}
              onSuccess={(reportId) => {
                setEditingPmReportId(null);
                setPrefillPmUnit(null);
                fetchBadgeCounts();
                openPmDetail(reportId, 'pm-all');
              }}
              onCancel={() => {
                setEditingPmReportId(null);
                setPrefillPmUnit(null);
                navigateTo('pm-dashboard');
              }}
            />
          )}

          {currentView === 'pm-all' && (
            <PmReportsListPage
              key={`pm-all-${refreshTick}-${pmAllInitialStatus}`}
              initialStatus={pmAllInitialStatus}
              onSelectReport={(id) => openPmDetail(id, 'pm-all')}
              onNavigateToCreate={() => navigateTo('pm-create')}
            />
          )}

          {currentView === 'pm-detail' && selectedPmReportId && (
            <PmDetailPage
              reportId={selectedPmReportId}
              onBack={() => navigateTo(pmOriginView || 'pm-all')}
              onEdit={openPmEdit}
              onOpenPartReport={(partId) => openPartDetail(partId, 'part-all')}
              onRefreshBadge={fetchBadgeCounts}
            />
          )}

          {/* Shared Administration Views */}
          {currentView === 'master-data' && (user.role === 'Admin' || user.role === 'Coordinator') && (
            <MasterDataPage />
          )}

          {currentView === 'user-management' && (user.role === 'Admin' || user.role === 'Coordinator') && (
            <UserManagementPage />
          )}

          {currentView === 'audit-logs' && (user.role === 'Admin' || user.role === 'Coordinator') && (
            <AuditLogPage />
          )}
          </motion.div>
        </main>
      </div>

      {/* Auto Logout Manager for Role Teknisi */}
      <AutoLogoutManager />

      {/* Call Center Export Modal */}
      <ExportModal
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
      />

      {/* Part Replacement Export Modal */}
      <PartExportModal
        isOpen={showPartExportModal}
        onClose={() => setShowPartExportModal(false)}
        defaultExportType={
          currentView === 'part-summary'
            ? 'part-summary'
            : currentView === 'part-unit-summary'
            ? 'unit-summary'
            : 'reports'
        }
      />

      {/* Report Category Export Modal */}
      <CategoryExportModal
        isOpen={showCategoryExportModal}
        onClose={() => setShowCategoryExportModal(false)}
        defaultCategory={
          currentView === 'cat-breakdown' || currentView === 'cat-calendar'
            ? 'Breakdown'
            : 'all'
        }
      />

      {/* Preventive Maintenance Export Modal */}
      <PmExportModal
        isOpen={showPmExportModal}
        onClose={() => setShowPmExportModal(false)}
      />

      {/* Entry Notification Summary Popup */}
      <EntryNotificationModal
        isOpen={showEntryNotification}
        activeModule={activeModule}
        onClose={() => setShowEntryNotification(false)}
        onSelectTicket={(id) => navigateTo('ticket-detail', id, currentView)}
        onSelectPartReport={(id) => openPartDetail(id, currentView)}
        onSelectPmReport={(id) => openPmDetail(id, currentView)}
        onNavigateToOpen={() => navigateTo('open-status')}
        onNavigateToPartAll={() => navigateTo('part-all')}
        onNavigateToBreakdown={() => navigateTo('cat-breakdown')}
        onNavigateToPmAll={() => navigateToPmAll('')}
        userName={user.name}
      />

      {/* Call Center Hand Over Auto Text Generator */}
      <HandOverModal
        isOpen={showHandOverModal}
        onClose={() => setShowHandOverModal(false)}
      />

      {/* ZZZ Diagonal Wipe / Shutter Page Transition */}
      <ZzzPageShutter
        transitionKey={`${activeModule}:${currentView}`}
        label={getViewTitle()}
      />

      {/* ZZZ Quick Command Palette (Ctrl+K) */}
      <ZzzCommandPalette
        isOpen={showCommandPalette}
        onClose={() => setShowCommandPalette(false)}
        userRole={user.role}
        isDark={isDark}
        onNavigate={(view, mod) => {
          if (mod && mod !== activeModule) {
            setActiveModule(mod);
          }
          navigateTo(view);
        }}
        onToggleTheme={toggleTheme}
        onRefresh={handleGlobalRefresh}
        onOpenInbox={() => setShowEntryNotification(true)}
        onOpenHandOver={() => setShowHandOverModal(true)}
        onOpenExport={activeModule === 'vendor-kpi' ? undefined : handleGlobalExport}
      />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <ThemeProvider>
          <LogoProvider>
            <VendorKpiProvider>
              <MainApp />
              <LogoModal />
              <SuccessSoundToast />
              <CustomCursorOverlay />
            </VendorKpiProvider>
          </LogoProvider>
        </ThemeProvider>
      </AuthProvider>
    </MotionConfig>
  );
}
