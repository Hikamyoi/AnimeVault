import React, { useEffect, useState } from 'react';
import { AppSession, SeasonTheme } from '../types';
import { SEASON_CONFIGS } from '../utils/seasonTheme';
import {
  fetchSeasonalShowcase,
  getCachedSeasonalShowcase,
  SeasonalShowcaseItem,
} from '../services/seasonalArtwork';
import {
  validateEmail,
  validatePassword,
  checkPasswordRules,
} from '../utils/authValidation';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Film,
  Shield,
  User as UserIcon,
  Eye as GuestIcon,
  Check,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';

interface AuthPageProps {
  initialMode: 'login' | 'register';
  activeSeason: SeasonTheme;
  loading?: boolean;
  onBack: () => void;
  onEmailLogin: (email: string, password: string) => Promise<void>;
  onEmailRegister: (name: string, email: string, password: string) => Promise<void>;
  onGoogleLogin: () => Promise<void>;
  onDemoLogin: (role: 'user' | 'admin') => void;
  onContinueAsGuest: () => void;
  session: AppSession;
}

export const AuthPage: React.FC<AuthPageProps> = ({
  initialMode,
  activeSeason,
  loading = false,
  onBack,
  onEmailLogin,
  onEmailRegister,
  onGoogleLogin,
  onDemoLogin,
  onContinueAsGuest,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [emailTouched, setEmailTouched] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const seasonCfg = SEASON_CONFIGS[activeSeason];
  const [showcaseItems, setShowcaseItems] = useState<SeasonalShowcaseItem[]>(() =>
    getCachedSeasonalShowcase(activeSeason)
  );
  const [showcaseIndex, setShowcaseIndex] = useState(0);
  const [showcaseImgFailed, setShowcaseImgFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setShowcaseIndex(0);
    setShowcaseImgFailed(false);
    const cached = getCachedSeasonalShowcase(activeSeason);
    if (cached.length > 0) {
      setShowcaseItems(cached);
      return;
    }
    fetchSeasonalShowcase(activeSeason).then((items) => {
      if (!active || items.length === 0) return;
      setShowcaseItems(items);
    });
    return () => {
      active = false;
    };
  }, [activeSeason]);

  const activeShowcase = showcaseItems[showcaseIndex] || null;
  const showcaseImageUrl =
    !showcaseImgFailed && activeShowcase
      ? activeShowcase.bannerImage || activeShowcase.coverImage
      : null;

  const emailCheck = validateEmail(email);
  const passwordRules = checkPasswordRules(password);
  const showEmailError = emailTouched && email.length > 0 && !emailCheck.valid;
  const confirmMismatch =
    mode === 'register' && confirmPassword.length > 0 && password !== confirmPassword;

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setFormError(null);
    setShowPassword(false);
    setShowConfirmPassword(false);
    setConfirmPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setEmailTouched(true);

    if (mode === 'register') {
      const cleanName = fullName.trim();
      if (cleanName.length < 2) {
        setFormError('Nama lengkap minimal 2 karakter.');
        return;
      }
      if (!emailCheck.valid) {
        setFormError(emailCheck.error || 'Format email tidak valid.');
        return;
      }
      const pwCheck = validatePassword(password);
      if (!pwCheck.valid) {
        setFormError(pwCheck.error || 'Password belum memenuhi kriteria keamanan.');
        return;
      }
      if (password !== confirmPassword) {
        setFormError('Konfirmasi password tidak cocok dengan password utama.');
        return;
      }

      setSubmitting(true);
      try {
        await onEmailRegister(cleanName, email.trim().toLowerCase(), password);
      } catch (err: unknown) {
        setFormError(err instanceof Error ? err.message : 'Gagal membuat akun. Coba lagi.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Login flow
    if (!emailCheck.valid) {
      setFormError(emailCheck.error || 'Format email tidak valid.');
      return;
    }
    if (!password) {
      setFormError('Password wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      await onEmailLogin(email.trim().toLowerCase(), password);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Email atau password tidak sesuai.');
    } finally {
      setSubmitting(false);
    }
  };

  const isBusy = loading || submitting;

  const ruleItems = [
    { label: 'Min. 8 karakter', ok: passwordRules.minLength },
    { label: '1 huruf kapital', ok: passwordRules.hasUpper },
    { label: '1 huruf biasa', ok: passwordRules.hasLower },
    { label: '1 angka', ok: passwordRules.hasNumber },
    { label: '1 karakter khusus', ok: passwordRules.hasSpecial },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 grid grid-cols-1 lg:grid-cols-12">
      {/* LEFT COLUMN: Clean Form */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-center px-6 sm:px-12 lg:px-14 py-8 sm:py-10 bg-slate-950">
        <div className="w-full max-w-md mx-auto space-y-6">
          {/* Back Button */}
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Beranda</span>
          </button>

          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-600/25">
              <Film className="w-4 h-4 text-white" />
            </div>
            <span className="font-['Outfit'] font-bold text-xl tracking-tight text-white">
              Anime<span className="text-indigo-400">Vault</span>
            </span>
          </div>

          {/* Heading */}
          <div>
            <h1 className="font-['Outfit'] text-3xl font-extrabold text-white tracking-tight">
              {mode === 'login' ? 'Selamat Datang' : 'Buat Akun'}
            </h1>
            <p className="text-sm text-slate-400 mt-1.5">
              {mode === 'login'
                ? 'Masuk untuk mengelola koleksi dan memantau peringkat kuis Anda.'
                : 'Daftar untuk menyimpan koleksi pribadi dan skor kuis Anda.'}
            </p>
          </div>

          {/* Form Error */}
          {formError && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Nama lengkap
                </label>
                <input
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Contoh: Andi Wijaya"
                  className="w-full px-4 py-3 rounded-full bg-slate-900 border border-slate-700/90 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Alamat email
              </label>
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (formError) setFormError(null);
                }}
                onBlur={() => setEmailTouched(true)}
                placeholder="nama@gmail.com"
                className={`w-full px-4 py-3 rounded-full bg-slate-900 border text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 transition-all ${
                  showEmailError
                    ? 'border-rose-500/80 focus:ring-rose-500'
                    : 'border-slate-700/90 focus:ring-indigo-500 focus:border-indigo-500'
                }`}
              />
              {showEmailError && (
                <p className="text-[11px] text-rose-400 mt-1.5 pl-2">
                  {emailCheck.error}
                </p>
              )}
            </div>

            {mode === 'login' ? (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="Masukkan password"
                    className="w-full pl-4 pr-11 py-3 rounded-full bg-slate-900 border border-slate-700/90 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (formError) setFormError(null);
                        }}
                        placeholder="Buat password"
                        className="w-full pl-4 pr-10 py-3 rounded-full bg-slate-900 border border-slate-700/90 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Ulangi password
                    </label>
                    <div className="relative">
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          if (formError) setFormError(null);
                        }}
                        placeholder="Ulangi password"
                        className={`w-full pl-4 pr-10 py-3 rounded-full bg-slate-900 border text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 transition-all ${
                          confirmMismatch
                            ? 'border-rose-500/80 focus:ring-rose-500'
                            : 'border-slate-700/90 focus:ring-indigo-500 focus:border-indigo-500'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={
                          showConfirmPassword
                            ? 'Sembunyikan ulangi password'
                            : 'Tampilkan ulangi password'
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Password Strength Checklist */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-2 gap-y-1.5 px-1">
                  {ruleItems.map((rule) => (
                    <div
                      key={rule.label}
                      className={`flex items-center gap-1.5 text-[11px] transition-colors ${
                        rule.ok ? 'text-emerald-400 font-medium' : 'text-slate-500'
                      }`}
                    >
                      <span
                        className={`w-3.5 h-3.5 rounded-full flex items-center justify-center border shrink-0 ${
                          rule.ok
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                            : 'border-slate-700'
                        }`}
                      >
                        {rule.ok && <Check className="w-2.5 h-2.5" />}
                      </span>
                      <span>{rule.label}</span>
                    </div>
                  ))}
                </div>

                {confirmMismatch && (
                  <p className="text-[11px] text-rose-400 pl-2">
                    Konfirmasi password belum sama.
                  </p>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={isBusy}
              className="w-full py-3 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold shadow-lg shadow-indigo-600/25 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {isBusy
                ? mode === 'login'
                  ? 'Memproses...'
                  : 'Mendaftarkan...'
                : mode === 'login'
                ? 'Masuk'
                : 'Buat akun'}
            </button>
          </form>

          {/* Subtle Google Login Option */}
          {mode === 'login' && (
            <button
              type="button"
              disabled={isBusy}
              onClick={async () => {
                setFormError(null);
                try {
                  await onGoogleLogin();
                } catch (err: unknown) {
                  setFormError(
                    err instanceof Error ? err.message : 'Login Google gagal atau dibatalkan.'
                  );
                }
              }}
              className="w-full py-2.5 rounded-full bg-slate-900 hover:bg-slate-800 border border-slate-700/90 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
            >
              Lanjut dengan Akun Google
            </button>
          )}

          {/* Quick Demo Login Cards (matching reference screenshot layout) */}
          {mode === 'login' && (
            <div className="space-y-3 pt-1">
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-800" />
                </div>
                <div className="relative flex justify-center text-[10px] font-semibold uppercase tracking-widest">
                  <span className="px-3 bg-slate-950 text-slate-500">
                    Login Cepat (Demo)
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => onDemoLogin('admin')}
                  className="p-3 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-amber-500/50 transition-all text-center space-y-1 cursor-pointer group"
                >
                  <div className="w-8 h-8 rounded-full bg-amber-500/15 text-amber-400 flex items-center justify-center mx-auto">
                    <Shield className="w-4 h-4" />
                  </div>
                  <p className="text-xs font-bold text-white">Admin</p>
                  <p className="text-[10px] text-slate-400">Panel Admin</p>
                </button>

                <button
                  type="button"
                  onClick={() => onDemoLogin('user')}
                  className="p-3 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-indigo-500/50 transition-all text-center space-y-1 cursor-pointer group"
                >
                  <div className="w-8 h-8 rounded-full bg-indigo-500/15 text-indigo-400 flex items-center justify-center mx-auto">
                    <UserIcon className="w-4 h-4" />
                  </div>
                  <p className="text-xs font-bold text-white">User</p>
                  <p className="text-[10px] text-slate-400">Akun Member</p>
                </button>

                <button
                  type="button"
                  onClick={onContinueAsGuest}
                  className="p-3 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-sky-500/50 transition-all text-center space-y-1 cursor-pointer group"
                >
                  <div className="w-8 h-8 rounded-full bg-sky-500/15 text-sky-400 flex items-center justify-center mx-auto">
                    <GuestIcon className="w-4 h-4" />
                  </div>
                  <p className="text-xs font-bold text-white">Guest</p>
                  <p className="text-[10px] text-slate-400">Akun Tamu</p>
                </button>
              </div>
            </div>
          )}

          {/* Mode Switch Footer */}
          <p className="text-center text-xs text-slate-400 pt-1">
            {mode === 'login' ? (
              <>
                Belum punya akun?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="font-bold text-indigo-400 hover:text-indigo-300 underline cursor-pointer"
                >
                  Daftar
                </button>
              </>
            ) : (
              <>
                Sudah punya akun?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-bold text-indigo-400 hover:text-indigo-300 underline cursor-pointer"
                >
                  Masuk
                </button>
              </>
            )}
          </p>
        </div>
      </div>

      {/* RIGHT COLUMN: Clean 2026 Seasonal Anime Poster Showcase (No Circle Frame) */}
      <div className="hidden lg:flex lg:col-span-6 xl:col-span-7 relative overflow-hidden items-center justify-center p-10 xl:p-14 bg-gradient-to-br from-slate-900 via-slate-950 to-indigo-950">
        {showcaseImageUrl && (
          <img
            key={`bg-${activeSeason}-${activeShowcase?.id}`}
            src={activeShowcase?.coverImage || showcaseImageUrl}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-28 blur-xl scale-110 transition-opacity duration-700"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-slate-950/65" />

        <div className="relative z-10 w-full max-w-2xl flex flex-col xl:flex-row items-center gap-8">
          {!showcaseImgFailed && activeShowcase?.coverImage && (
            <div className="w-56 xl:w-64 aspect-[2/3] rounded-2xl overflow-hidden shadow-2xl border border-white/15 bg-slate-900 shrink-0">
              <img
                key={`poster-${activeSeason}-${activeShowcase.id}`}
                src={activeShowcase.coverImage}
                alt={activeShowcase.title}
                referrerPolicy="no-referrer"
                onError={() => setShowcaseImgFailed(true)}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="space-y-3 text-center xl:text-left">
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
              {activeShowcase?.moodLabel || `${seasonCfg.label} 2026`}
            </p>
            {activeShowcase && (
              <p className="text-sm font-bold text-white/95">
                {activeShowcase.title}
              </p>
            )}
            <h2 className="font-['Outfit'] text-2xl xl:text-3xl font-extrabold text-white leading-tight drop-shadow-md">
              Koleksi anime Anda sudah menunggu.
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Catat tontonan, tulis review pribadi, susun tier list, dan uji pengetahuanmu di arena kuis trivia.
            </p>

            {showcaseItems.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  setShowcaseImgFailed(false);
                  setShowcaseIndex((prev) => (prev + 1) % showcaseItems.length);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 mt-1 rounded-lg bg-slate-950/75 hover:bg-slate-900/90 border border-white/15 text-xs font-semibold text-slate-200 backdrop-blur-md transition-colors cursor-pointer"
                title="Ganti poster anime 2026 musim ini"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Ganti Poster</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
