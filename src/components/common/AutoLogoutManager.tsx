import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../../context/AuthContext.js';
import { apiRequest } from '../../services/api.js';
import { Clock, ShieldAlert, CheckCircle2, LogOut } from 'lucide-react';

// Inactivity configuration for Teknisi role
// 15 minutes total inactivity timeout with a 60-second warning countdown
const INACTIVITY_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes
const WARNING_THRESHOLD_MS = 60 * 1000; // 60 seconds warning

const STORAGE_KEY = 'last_activity_teknisi';

export const AutoLogoutManager: React.FC = () => {
  const { user, logout } = useAuth();
  const [showWarning, setShowWarning] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState(60);
  const isLoggingOutRef = useRef(false);

  const isTeknisi = user?.role?.toLowerCase() === 'teknisi';

  // Update activity timestamp in localStorage (throttled)
  const resetActivity = useCallback(() => {
    if (!isTeknisi) return;
    try {
      localStorage.setItem(STORAGE_KEY, Date.now().toString());
    } catch {
      // ignore storage errors
    }
    if (showWarning) {
      setShowWarning(false);
    }
  }, [isTeknisi, showWarning]);

  // Handle immediate manual logout
  const handleManualLogout = async () => {
    if (isLoggingOutRef.current) return;
    isLoggingOutRef.current = true;
    try {
      await apiRequest('/auth/logout?reason=manual', { method: 'POST' });
    } catch {
      // ignore
    }
    await logout();
  };

  // Perform automatic logout due to inactivity
  const performAutoLogout = useCallback(async () => {
    if (isLoggingOutRef.current) return;
    isLoggingOutRef.current = true;
    setShowWarning(false);

    try {
      sessionStorage.setItem(
        'auto_logout_msg',
        'Technician session was automatically logged out after 15 minutes of inactivity for data security.'
      );
      await apiRequest('/auth/logout?reason=inactivity', { method: 'POST' });
    } catch {
      // ignore
    }

    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem('auth_user_role');
    } catch {
      // ignore
    }

    await logout();
  }, [logout]);

  const checkExpiration = useCallback(() => {
    if (!isTeknisi || isLoggingOutRef.current) return;
    const storedTime = localStorage.getItem(STORAGE_KEY);
    if (!storedTime) return;
    const lastActive = parseInt(storedTime, 10);
    if (isNaN(lastActive)) return;
    const now = Date.now();
    const elapsed = now - lastActive;

    if (elapsed >= INACTIVITY_TIMEOUT_MS) {
      performAutoLogout();
    } else if (elapsed >= INACTIVITY_TIMEOUT_MS - WARNING_THRESHOLD_MS) {
      const left = Math.max(1, Math.ceil((INACTIVITY_TIMEOUT_MS - elapsed) / 1000));
      setSecondsRemaining(left);
      setShowWarning(true);
    } else {
      if (showWarning) {
        setShowWarning(false);
      }
    }
  }, [isTeknisi, performAutoLogout, showWarning]);

  useEffect(() => {
    if (!isTeknisi) {
      setShowWarning(false);
      return;
    }

    // Check expiration immediately on mount
    checkExpiration();

    // Initialize activity timestamp if not present
    const existing = localStorage.getItem(STORAGE_KEY);
    if (!existing) {
      localStorage.setItem(STORAGE_KEY, Date.now().toString());
    }

    // Event listeners to detect technician activity
    const activityEvents = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart', 'click'];
    let lastThrottledTime = Date.now();

    const handleUserInteraction = () => {
      const now = Date.now();
      // Throttle writes to localStorage to once every 2 seconds
      if (now - lastThrottledTime > 2000) {
        lastThrottledTime = now;
        try {
          localStorage.setItem(STORAGE_KEY, now.toString());
        } catch {
          // ignore
        }
        if (showWarning) {
          setShowWarning(false);
        }
      }
    };

    activityEvents.forEach((evt) => {
      window.addEventListener(evt, handleUserInteraction, { passive: true });
    });

    // Save timestamp when page is hidden or closed (tab close, browser close, app switch)
    const handleUnloadOrHide = () => {
      try {
        localStorage.setItem(STORAGE_KEY, Date.now().toString());
      } catch {
        // ignore
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkExpiration();
      } else {
        handleUnloadOrHide();
      }
    };

    const handleFocus = () => {
      checkExpiration();
    };

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        checkExpiration();
      }
    };

    window.addEventListener('beforeunload', handleUnloadOrHide);
    window.addEventListener('pagehide', handleUnloadOrHide);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('storage', handleStorageChange);

    // Check timer every 1000ms
    const intervalId = setInterval(() => {
      checkExpiration();
    }, 1000);

    return () => {
      activityEvents.forEach((evt) => {
        window.removeEventListener(evt, handleUserInteraction);
      });
      window.removeEventListener('beforeunload', handleUnloadOrHide);
      window.removeEventListener('pagehide', handleUnloadOrHide);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('storage', handleStorageChange);
      clearInterval(intervalId);
    };
  }, [isTeknisi, checkExpiration]);

  if (!isTeknisi || !showWarning) {
    return null;
  }

  const progressPercent = Math.min(100, Math.max(0, (secondsRemaining / 60) * 100));

  return (
    <div className="vt-modal-stage vt-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/60 backdrop-blur-xs">
      <div className="vt-modal-pop bg-white rounded-[24px] border border-[#F3D8A8] shadow-2xl max-w-md w-full p-6 text-center space-y-4">
        {/* Warning Icon Header */}
        <div className="w-14 h-14 mx-auto rounded-full bg-[#FDF6E9] border border-[#F3D8A8] flex items-center justify-center text-[#B87514] shadow-sm">
          <Clock className="w-7 h-7 stroke-[2.2] animate-pulse" />
        </div>

        <div className="space-y-1.5">
          <div className="vt-badge-pending inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FDF6E9] text-[#B87514] border border-[#F3D8A8]">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Technician Session Warning</span>
          </div>
          <h3 className="text-[18px] font-bold text-[#0F172A]">
            No Activity Detected
          </h3>
          <p className="text-[13px] text-[#64748B] leading-relaxed">
            For operational data security, your account will be automatically logged out in:
          </p>
        </div>

        {/* Countdown Badge */}
        <div className="py-3 px-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[16px] space-y-2">
          <div className="text-[28px] font-mono font-extrabold text-[#B87514]">
            {secondsRemaining} <span className="text-sm font-semibold text-[#64748B]">seconds</span>
          </div>

          {/* Progress bar */}
          <div className="w-full bg-[#E2E8F0] h-2 rounded-full overflow-hidden">
            <div
              className="bg-[#F29B38] h-full transition-all duration-1000 ease-linear rounded-full"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={resetActivity}
            className="w-full sm:flex-1 py-2.5 px-4 rounded-[12px] text-xs font-bold text-white bg-[#0F766E] hover:bg-[#115E59] transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Stay Logged In</span>
          </button>

          <button
            type="button"
            onClick={handleManualLogout}
            className="w-full sm:w-auto py-2.5 px-3.5 rounded-[12px] text-xs font-semibold text-[#64748B] hover:text-[#C53B49] hover:bg-[#FDF0F1] border border-[#E2E8F0] transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Log Out Now</span>
          </button>
        </div>
      </div>
    </div>
  );
};
