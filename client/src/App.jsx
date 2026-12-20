import React, { useEffect, useState } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
} from 'react-router-dom';
import {
  createBusiness,
  createLm,
  deleteBusiness,
  deleteLm,
  fetchBusinesses,
  fetchClubNorms,
  fetchLms,
  fetchPolicyMasters,
  getAuthStatus,
  logoutUser,
  updateBusiness,
  updateLm,
} from './api/client.js';
import ChangePasswordModal from './components/ChangePasswordModal.jsx';
import ConfirmDialog from './components/ConfirmDialog.jsx';
import CreateModal from './components/CreateModal.jsx';
import Layout from './components/Layout.jsx';
import LoginPage from './components/LoginPage.jsx';
import AgencyDashboardPage from './pages/AgencyDashboardPage.jsx';
import BusinessesPage from './pages/BusinessesPage.jsx';
import ClubNormsPage from './pages/ClubNormsPage.jsx';
import LifeMitrasPage from './pages/LifeMitrasPage.jsx';
import LmDashboardPage from './pages/LmDashboardPage.jsx';
import ReportsPage from './pages/ReportsPage.jsx';
import { getCurrentFinancialYear } from './utils/financialYear.js';

function AuthenticatedWorkspace({ user, onUserUpdated, onLogout }) {
  const [financialYear, setFinancialYear] = useState(() =>
    getCurrentFinancialYear()
  );
  const [lms, setLms] = useState([]);
  const [businesses, setBusinesses] = useState([]);
  const [clubNorms, setClubNorms] = useState([]);
  const [policyMasters, setPolicyMasters] = useState([]);
  const [loadingBase, setLoadingBase] = useState(true);
  const [normsLoading, setNormsLoading] = useState(false);
  const [globalError, setGlobalError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const [resourceModal, setResourceModal] = useState(null);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [confirmState, setConfirmState] = useState({
    open: false,
    type: null,
    item: null,
    busy: false,
  });

  useEffect(() => {
    let active = true;

    async function loadInitial() {
      setLoadingBase(true);
      setGlobalError('');
      try {
        const [lmRes, bizRes, normsRes, policiesRes] = await Promise.all([
          fetchLms(),
          fetchBusinesses(),
          fetchClubNorms(financialYear),
          fetchPolicyMasters(),
        ]);
        if (active) {
          setLms(lmRes.items || []);
          setBusinesses(bizRes.items || []);
          setClubNorms(normsRes.items || []);
          setPolicyMasters(policiesRes.items || []);
        }
      } catch (err) {
        if (active) {
          setGlobalError(err.message || 'Failed to load workspace data');
        }
      } finally {
        if (active) {
          setLoadingBase(false);
        }
      }
    }

    loadInitial();
    return () => {
      active = false;
    };
  }, []);

  const handleFinancialYearChange = async (nextFy) => {
    setFinancialYear(nextFy);
    setNormsLoading(true);
    setGlobalError('');
    try {
      const res = await fetchClubNorms(nextFy);
      setClubNorms(res.items || []);
    } catch (err) {
      setGlobalError(err.message || 'Failed to load club norms');
    } finally {
      setNormsLoading(false);
    }
  };

  const triggerRecalculation = () => {
    setRefreshKey((prev) => prev + 1);
  };

  const sortBusinesses = (list) =>
    [...list].sort(
      (a, b) =>
        new Date(b.businessDate || b.createdAt).getTime() -
        new Date(a.businessDate || a.createdAt).getTime()
    );

  const handleSaveResource = async (values) => {
    if (!resourceModal) {
      return;
    }

    const { mode, item: editingItem } = resourceModal;
    setGlobalError('');

    if (mode === 'lm') {
      if (editingItem) {
        const { item } = await updateLm(editingItem._id, values);
        setLms((prev) =>
          prev.map((row) => (row._id === editingItem._id ? item : row))
        );
        setBusinesses((prev) =>
          prev.map((biz) =>
            biz.lmId && biz.lmId._id === item._id
              ? {
                  ...biz,
                  lmId: {
                    _id: item._id,
                    iaCode: item.iaCode,
                    name: item.name,
                    mobileNumber: item.mobileNumber,
                  },
                }
              : biz
          )
        );
      } else {
        const { item } = await createLm(values);
        setLms((prev) => [item, ...prev]);
      }
      triggerRecalculation();
      return;
    }

    if (mode === 'business') {
      if (editingItem) {
        const { item } = await updateBusiness(editingItem._id, values);
        setBusinesses((prev) =>
          sortBusinesses(
            prev.map((row) => (row._id === editingItem._id ? item : row))
          )
        );
      } else {
        const { item } = await createBusiness(values);
        setBusinesses((prev) => sortBusinesses([item, ...prev]));
      }
      triggerRecalculation();
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmState.item) {
      return;
    }
    setConfirmState((prev) => ({ ...prev, busy: true }));
    setGlobalError('');

    try {
      if (confirmState.type === 'lm') {
        await deleteLm(confirmState.item._id);
        setLms((prev) =>
          prev.filter((row) => row._id !== confirmState.item._id)
        );
      } else if (confirmState.type === 'business') {
        await deleteBusiness(confirmState.item._id);
        setBusinesses((prev) =>
          prev.filter((row) => row._id !== confirmState.item._id)
        );
      }
      setConfirmState({ open: false, type: null, item: null, busy: false });
      triggerRecalculation();
    } catch (err) {
      setGlobalError(err.message || 'Delete operation failed');
      setConfirmState({ open: false, type: null, item: null, busy: false });
    }
  };

  return (
    <Layout
      user={user}
      financialYear={financialYear}
      onFinancialYearChange={handleFinancialYearChange}
      onOpenChangePassword={() => setPasswordModalOpen(true)}
      onLogout={onLogout}
    >
      {globalError && (
        <div className="alert alert-error mb-md" role="alert">
          {globalError}
        </div>
      )}

      <Routes>
        <Route
          path="/"
          element={
            <AgencyDashboardPage
              user={user}
              financialYear={financialYear}
              onFinancialYearChange={handleFinancialYearChange}
              refreshKey={refreshKey}
              onOpenNewLm={() => setResourceModal({ mode: 'lm', item: null })}
              onOpenNewBusiness={() =>
                setResourceModal({ mode: 'business', item: null })
              }
            />
          }
        />
        <Route
          path="/lms"
          element={
            <LifeMitrasPage
              lms={lms}
              financialYear={financialYear}
              refreshKey={refreshKey}
              loading={loadingBase}
              onNewLm={() => setResourceModal({ mode: 'lm', item: null })}
              onEditLm={(item) => setResourceModal({ mode: 'lm', item })}
              onDeleteLm={(item) =>
                setConfirmState({ open: true, type: 'lm', item, busy: false })
              }
            />
          }
        />
        <Route
          path="/lms/:lmId"
          element={
            <LmDashboardPage
              lms={lms}
              financialYear={financialYear}
              onFinancialYearChange={handleFinancialYearChange}
              refreshKey={refreshKey}
              onAddBusinessForLm={(lmId) =>
                setResourceModal({
                  mode: 'business',
                  item: null,
                  defaultLmId: lmId,
                })
              }
              onEditBusiness={(item) =>
                setResourceModal({ mode: 'business', item })
              }
              onDeleteBusiness={(item) =>
                setConfirmState({
                  open: true,
                  type: 'business',
                  item,
                  busy: false,
                })
              }
            />
          }
        />
        <Route
          path="/businesses"
          element={
            <BusinessesPage
              businesses={businesses}
              financialYear={financialYear}
              loading={loadingBase}
              onNewBusiness={() =>
                setResourceModal({ mode: 'business', item: null })
              }
              onEditBusiness={(item) =>
                setResourceModal({ mode: 'business', item })
              }
              onDeleteBusiness={(item) =>
                setConfirmState({
                  open: true,
                  type: 'business',
                  item,
                  busy: false,
                })
              }
            />
          }
        />
        <Route
          path="/club-norms"
          element={
            <ClubNormsPage
              financialYear={financialYear}
              norms={clubNorms}
              loading={loadingBase || normsLoading}
              onNormsChange={setClubNorms}
              onChanged={triggerRecalculation}
            />
          }
        />
        <Route
          path="/reports"
          element={
            <ReportsPage
              lms={lms}
              financialYear={financialYear}
              refreshKey={refreshKey}
            />
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {resourceModal && (
        <CreateModal
          mode={resourceModal.mode}
          lms={lms}
          policyMasters={policyMasters}
          initialItem={resourceModal.item}
          defaultLmId={resourceModal.defaultLmId || ''}
          onClose={() => setResourceModal(null)}
          onSubmit={handleSaveResource}
        />
      )}

      <ConfirmDialog
        open={confirmState.open}
        title={
          confirmState.type === 'lm'
            ? 'Delete Life Mitra'
            : 'Delete Business Record'
        }
        message={
          confirmState.item
            ? confirmState.type === 'lm'
              ? `Are you sure you want to delete "${confirmState.item.name}" (${confirmState.item.iaCode})?`
              : `Are you sure you want to delete policy "${confirmState.item.policyName || confirmState.item.policyNumber || 'selected policy'}" for ${confirmState.item.customerName}?`
            : ''
        }
        busy={confirmState.busy}
        onCancel={() =>
          setConfirmState({ open: false, type: null, item: null, busy: false })
        }
        onConfirm={handleConfirmDelete}
      />
      {passwordModalOpen && (
        <ChangePasswordModal
          user={user}
          onClose={() => setPasswordModalOpen(false)}
          onPasswordUpdated={() =>
            onUserUpdated({ ...user, hasPassword: true })
          }
        />
      )}
    </Layout>
  );
}

export default function App() {
  const [authState, setAuthState] = useState({
    loading: true,
    authenticated: false,
    user: null,
    error: '',
  });

  const authErrorParam = new URLSearchParams(window.location.search).get(
    'authError'
  );

  useEffect(() => {
    let active = true;

    async function checkSession() {
      try {
        const data = await getAuthStatus();
        if (active) {
          setAuthState({
            loading: false,
            authenticated: Boolean(data.authenticated),
            user: data.user || null,
            error: '',
          });
        }
      } catch (err) {
        if (active) {
          setAuthState({
            loading: false,
            authenticated: false,
            user: null,
            error: err.message || 'Unable to verify session',
          });
        }
      }
    }

    checkSession();
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    try {
      await logoutUser();
    } finally {
      setAuthState({
        loading: false,
        authenticated: false,
        user: null,
        error: '',
      });
      if (window.location.search) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    }
  };

  const handleAuthSuccess = (user) => {
    setAuthState({
      loading: false,
      authenticated: true,
      user,
      error: '',
    });
  };

  if (authState.loading) {
    return (
      <main className="auth-shell">
        <div className="loading-card">Checking authentication...</div>
      </main>
    );
  }

  if (!authState.authenticated || !authState.user) {
    return (
      <LoginPage
        authError={authErrorParam || authState.error}
        onAuthSuccess={handleAuthSuccess}
      />
    );
  }

  return (
    <BrowserRouter>
      <AuthenticatedWorkspace
        user={authState.user}
        onUserUpdated={(nextUser) =>
          setAuthState((prev) => ({ ...prev, user: nextUser }))
        }
        onLogout={handleLogout}
      />
    </BrowserRouter>
  );
}
