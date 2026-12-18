import React, { useState, useEffect } from 'react';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  AlertTriangle,
  ArrowRight,
  Loader2,
  Clock,
  ShieldCheck,
  UserCog,
  Wrench,
  Building2,
  CheckCircle2
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '../context/AuthContext.js';
import { useTheme } from '../context/ThemeContext.js';
import { GrandIndonesiaLogo } from '../components/common/GrandIndonesiaLogo.js';
import { SPRING_BOUNCY, SPRING_SOFT } from '../components/common/PlayfulMotion.js';
import {
  ZzzFolderPanel,
  ZzzCornerBrackets,
  ZzzBarcode,
  ZzzSticker,
  ZzzHazardBar
} from '../components/common/ZzzChrome.js';

interface DemoAccount {
  id: string;
  role: string;
  email: string;
  password: string;
  summary: string;
  icon: React.FC<{ className?: string }>;
}

const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    id: 'admin',
    role: 'Admin',
    email: 'admin@grandindonesia.demo',
    password: 'DemoPassword123!',
    summary: 'Full access & settings',
    icon: ShieldCheck
  },
  {
    id: 'coordinator',
    role: 'Coordinator',
    email: 'coordinator@grandindonesia.demo',
    password: 'DemoPassword123!',
    summary: 'Approvals & KPI review',
    icon: UserCog
  },
  {
    id: 'technician',
    role: 'Technician',
    email: 'technician@grandindonesia.demo',
    password: 'DemoPassword123!',
    summary: 'Field tickets & PM logs',
    icon: Wrench
  },
  {
    id: 'vendor',
    role: 'Vendor',
    email: 'vendor@grandindonesia.demo',
    password: 'DemoPassword123!',
    summary: 'Vendor maintenance view',
    icon: Building2
  }
];

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { isProfessional } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [selectedDemoId, setSelectedDemoId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    try {
      const msg = sessionStorage.getItem('auto_logout_msg');
      if (msg) {
        setInfoMsg(msg);
        sessionStorage.removeItem('auto_logout_msg');
      }
    } catch {
      // ignore
    }
  }, []);

  const handleSelectDemoAccount = (account: DemoAccount) => {
    setEmail(account.email);
    setPassword(account.password);
    setSelectedDemoId(account.id);
    setErrorMsg('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setLoading(true);

    try {
      await login(email, password);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to sign in. Please check your email and password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={`min-h-screen relative flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8 overflow-hidden ${
        isProfessional
          ? 'bg-gradient-to-br from-[#F8FAFC] via-white to-[#F0FDFA] dark:from-[#0B1120] dark:via-[#0F172A] dark:to-[#042F2E]/35'
          : 'zzz-dot-canvas'
      }`}
    >
      {/* Atmosphere & Stripes — ZZZ Skin Only */}
      {!isProfessional && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 zzz-crt-scanlines opacity-55"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-0 right-0 h-2 zzz-hazard-stripe border-b border-[#0E0E11]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-0 right-0 h-1.5 zzz-hazard-stripe-orange opacity-85"
          />
          <ZzzCornerBrackets
            colorClass="border-[#D8FF00]/30"
            size="md"
            className="hidden sm:block !inset-5"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#D8FF00]/[0.07] blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-[#FF5A1F]/[0.08] blur-3xl"
          />
        </>
      )}

      {/* Subtle Corporate Ambient Top Strip in Professional Skin */}
      {isProfessional && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#0F172A] via-[#0F766E] to-[#0284C7]"
        />
      )}

      <div className="relative z-10 sm:mx-auto sm:w-full sm:max-w-[492px]">
        <motion.div
          initial={{ opacity: 0, y: -14, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={SPRING_BOUNCY}
          className="mb-5"
        >
          <GrandIndonesiaLogo variant="login" />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ ...SPRING_BOUNCY, delay: 0.05 }}
        >
          <ZzzFolderPanel
            tabLabel="ACCESS TERMINAL"
            tabAccent="volt"
            barcode="GI-OPS-01"
            sticker={{ label: 'DEMO PASS', tone: isProfessional ? 'volt' : 'orange' }}
            halftone
            scanlines
            brackets
            bodyClassName="py-6 px-6 sm:px-7"
          >
            <div className="mb-5 text-left flex items-start justify-between gap-3">
              <div>
                <h2
                  className={`leading-tight tracking-tight ${
                    isProfessional
                      ? 'text-[20px] font-bold text-[#0F172A] dark:text-[#F8FAFC]'
                      : 'font-display text-[22px] font-black text-[#0E0E11] dark:text-[#F4F4F6]'
                  }`}
                >
                  Operations Access Portal
                </h2>
                <p
                  className={`text-[13px] mt-1 ${
                    isProfessional
                      ? 'text-slate-500 dark:text-slate-400'
                      : 'text-[#52525E] dark:text-[#9A9AA8]'
                  }`}
                >
                  Sign in with a demo role below or your workspace credentials.
                </p>
              </div>
              <ZzzSticker
                label="LIVE"
                tone={isProfessional ? 'mint' : 'dark'}
                tilt={isProfessional ? 'flat' : 'left'}
                className="mt-1 shrink-0"
              />
            </div>

            <AnimatePresence>
              {infoMsg && (
                <motion.div
                  key="vt-login-info-msg"
                  initial={{ opacity: 0, y: -8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.96 }}
                  transition={SPRING_SOFT}
                  className={`mb-4 p-3.5 bg-[#FFFBEB] dark:bg-[#F59E0B]/15 flex items-start gap-2.5 text-xs text-[#B45309] dark:text-[#FBBF24] leading-relaxed ${
                    isProfessional
                      ? 'rounded-lg border border-amber-300/80 dark:border-amber-500/40'
                      : 'border-2 border-[#F59E0B]/60 zzz-chamfer-sm'
                  }`}
                >
                  <Clock className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{infoMsg}</span>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {errorMsg && (
                <motion.div
                  key={errorMsg}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: [0, -7, 7, -4, 4, 0] }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.34 }}
                  className={`mb-4 p-3.5 bg-[#FFF1F2] dark:bg-[#F43F5E]/15 flex items-start gap-2.5 text-xs text-[#BE123C] dark:text-[#FB7185] font-medium ${
                    isProfessional
                      ? 'rounded-lg border border-rose-300/80 dark:border-rose-500/40'
                      : 'border-2 border-[#F43F5E]/70 zzz-chamfer-sm'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* 1-Click Quick Demo Role Auto-Fill */}
            <div
              className={`mb-5 relative p-3.5 ${
                isProfessional
                  ? 'rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800'
                  : 'bg-[#F2F2ED] dark:bg-[#0E0E11] border-2 border-[#D4D4CC] dark:border-[#2A2A35] zzz-chamfer-sm'
              }`}
            >
              <div className="flex items-center justify-between mb-2.5">
                <div className="flex items-center gap-2">
                  <ZzzHazardBar tone="volt" className="w-9 h-2.5" />
                  <span
                    className={`text-[11px] uppercase tracking-wider ${
                      isProfessional
                        ? 'font-bold text-[#0F766E] dark:text-[#2DD4BF]'
                        : 'font-display font-extrabold text-[#0E0E11] dark:text-[#D8FF00]'
                    }`}
                  >
                    Quick Demo Access
                  </span>
                </div>
                <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                  Portfolio Sandbox
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {DEMO_ACCOUNTS.map((account) => {
                  const Icon = account.icon;
                  const isSelected = selectedDemoId === account.id;

                  if (isProfessional) {
                    return (
                      <button
                        key={account.id}
                        type="button"
                        onClick={() => handleSelectDemoAccount(account)}
                        className={`relative w-full text-left px-3 py-2.5 rounded-lg cursor-pointer border transition-all ${
                          isSelected
                            ? 'bg-[#F0FDFA] dark:bg-[#0F766E]/25 border-[#0F766E] dark:border-[#14B8A6] ring-1 ring-[#0F766E]/30 shadow-xs'
                            : 'bg-white dark:bg-[#0F172A] border-slate-200 dark:border-slate-800 hover:border-[#0F766E]/60 dark:hover:border-[#14B8A6]/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span
                            className={`flex items-center gap-1.5 text-[12px] font-bold ${
                              isSelected
                                ? 'text-[#0F766E] dark:text-[#2DD4BF]'
                                : 'text-[#0F172A] dark:text-[#F8FAFC]'
                            }`}
                          >
                            <Icon
                              className={`w-3.5 h-3.5 shrink-0 ${
                                isSelected
                                  ? 'text-[#0F766E] dark:text-[#2DD4BF]'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            />
                            {account.role}
                          </span>
                          {isSelected && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#2DD4BF] shrink-0" />
                          )}
                        </div>
                        <p className="text-[10.5px] mt-0.5 truncate text-slate-500 dark:text-slate-400">
                          {account.summary}
                        </p>
                      </button>
                    );
                  }

                  return (
                    <div key={account.id} className="relative group">
                      <div
                        aria-hidden="true"
                        className={`zzz-chamfer-sm pointer-events-none absolute inset-0 translate-x-[3px] translate-y-[3px] transition-colors ${
                          isSelected
                            ? 'bg-[#D8FF00]'
                            : 'bg-[#000000]/80 group-hover:bg-[#FF5A1F]'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => handleSelectDemoAccount(account)}
                        className={`zzz-tactical-press zzz-chamfer-sm relative w-full text-left px-3 py-2.5 cursor-pointer border-2 overflow-hidden ${
                          isSelected
                            ? 'bg-[#1D2110] border-[#D8FF00]'
                            : 'bg-white dark:bg-[#18181F] border-[#D4D4CC] dark:border-[#323240] group-hover:border-[#D8FF00]'
                        }`}
                      >
                        <div
                          aria-hidden="true"
                          className={`pointer-events-none absolute bottom-0 right-0 w-5 h-5 ${
                            isSelected ? 'zzz-diagonal-accent-volt opacity-65' : 'zzz-diagonal-accent-orange opacity-30'
                          }`}
                        />
                        <div className="relative z-10 flex items-center justify-between gap-1.5">
                          <span
                            className={`flex items-center gap-1.5 text-[12px] font-display font-extrabold ${
                              isSelected ? 'text-[#F4F4F6]' : 'text-[#0E0E11] dark:text-[#F4F4F6]'
                            }`}
                          >
                            <Icon
                              className={`w-3.5 h-3.5 shrink-0 ${
                                isSelected ? 'text-[#D8FF00]' : 'text-[#FF5A1F]'
                              }`}
                            />
                            {account.role}
                          </span>
                          {isSelected && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#D8FF00] shrink-0" />
                          )}
                        </div>
                        <p
                          className={`relative z-10 text-[10px] mt-0.5 truncate ${
                            isSelected ? 'text-[#D4D4DC]' : 'text-[#52525E] dark:text-[#9A9AA8]'
                          }`}
                        >
                          {account.summary}
                        </p>
                      </button>
                    </div>
                  );
                })}
              </div>
              {selectedDemoId && (
                <p
                  className={`mt-2.5 text-[11px] font-medium ${
                    isProfessional
                      ? 'text-[#0F766E] dark:text-[#2DD4BF]'
                      : 'text-[#0E0E11] dark:text-[#D8FF00]'
                  }`}
                >
                  Credentials pre-filled for <span className="font-mono font-bold">{email}</span>. Click Sign In below.
                </p>
              )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className={`block text-[12px] mb-1.5 ${
                    isProfessional
                      ? 'font-semibold text-slate-700 dark:text-slate-300'
                      : 'font-display font-bold text-[#0E0E11] dark:text-[#D4D4DC]'
                  }`}
                >
                  Email Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Mail className="w-4 h-4 stroke-[2]" />
                  </div>
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setSelectedDemoId(null);
                    }}
                    placeholder="admin@grandindonesia.demo"
                    className={`w-full text-[13px] pl-10 pr-3.5 py-2.5 font-mono font-medium focus:outline-none transition-colors ${
                      isProfessional
                        ? 'rounded-lg bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 text-[#0F172A] dark:text-[#F8FAFC] placeholder-slate-400 focus:border-[#0F766E] dark:focus:border-[#14B8A6]'
                        : 'bg-white dark:bg-[#0E0E11] border-2 border-[#D4D4CC] dark:border-[#2D2D38] zzz-chamfer-sm text-[#0E0E11] dark:text-[#F4F4F6] placeholder-[#8E8E9E] focus:border-[#D8FF00]'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className={`block text-[12px] mb-1.5 ${
                    isProfessional
                      ? 'font-semibold text-slate-700 dark:text-slate-300'
                      : 'font-display font-bold text-[#0E0E11] dark:text-[#D4D4DC]'
                  }`}
                >
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4 stroke-[2]" />
                  </div>
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setSelectedDemoId(null);
                    }}
                    placeholder="••••••••"
                    className={`w-full text-[13px] pl-10 pr-10 py-2.5 font-mono font-medium focus:outline-none transition-colors ${
                      isProfessional
                        ? 'rounded-lg bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 text-[#0F172A] dark:text-[#F8FAFC] placeholder-slate-400 focus:border-[#0F766E] dark:focus:border-[#14B8A6]'
                        : 'bg-white dark:bg-[#0E0E11] border-2 border-[#D4D4CC] dark:border-[#2D2D38] zzz-chamfer-sm text-[#0E0E11] dark:text-[#F4F4F6] placeholder-[#8E8E9E] focus:border-[#D8FF00]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className={`absolute inset-y-0 right-0 pr-3.5 flex items-center transition-colors cursor-pointer ${
                      isProfessional
                        ? 'text-slate-400 hover:text-[#0F766E] dark:hover:text-[#2DD4BF]'
                        : 'text-[#52525E] dark:text-[#8E8E9E] hover:text-[#FF5A1F] dark:hover:text-[#D8FF00]'
                    }`}
                    title={showPassword ? 'Hide password' : 'Show password'}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4 stroke-[2]" />
                    ) : (
                      <Eye className="w-4 h-4 stroke-[2]" />
                    )}
                  </button>
                </div>
              </div>

              <div className={isProfessional ? 'pt-2' : 'pt-2 zzz-drop-shadow-sm'}>
                <button
                  type="submit"
                  disabled={loading}
                  className={
                    isProfessional
                      ? 'group w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg text-[14px] font-bold text-white bg-[#0F766E] hover:bg-[#115E59] dark:bg-[#0D9488] dark:hover:bg-[#14B8A6] shadow-sm transition-all disabled:opacity-50 cursor-pointer'
                      : 'zzz-arcade-btn zzz-ink-on-volt group w-full flex items-center justify-center gap-2 py-3.5 px-4 text-[14px] font-display font-black tracking-wider uppercase text-[#0E0E11] bg-[#D8FF00] hover:bg-[#E5FF4D] disabled:opacity-50 cursor-pointer'
                  }
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign In</span>
                      <ArrowRight className="w-4 h-4 stroke-[2.3] transition-transform duration-150 group-hover:translate-x-1" />
                    </>
                  )}
                </button>
              </div>
            </form>

            <div
              className={`mt-5 pt-3.5 border-t flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] ${
                isProfessional
                  ? 'border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
                  : 'border-[#D4D4CC] dark:border-[#25252F] text-[#52525E] dark:text-[#8E8E9E]'
              }`}
            >
              <p className="text-center sm:text-left">
                Fictional portfolio sample data for Grand Indonesia operations.
              </p>
              <ZzzBarcode compact className="shrink-0 opacity-65" />
            </div>
          </ZzzFolderPanel>
        </motion.div>
      </div>
    </div>
  );
};
