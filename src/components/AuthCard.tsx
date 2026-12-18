import { useState } from 'react';
import { Eye, EyeOff, Loader2, Mail } from 'lucide-react';

export type AuthMode = 'giris' | 'kayit' | 'sifre';

export interface EmailAuthInput {
  mode: AuthMode;
  name: string;
  email: string;
  password: string;
}

interface AuthCardProps {
  onEmailAuth: (input: EmailAuthInput) => Promise<string | null>;
  onGoogleSignIn: () => void;
  busy: boolean;
  notice: string | null;
}

const TABS: Array<{ id: AuthMode; label: string }> = [
  { id: 'giris', label: 'Giriş yap' },
  { id: 'kayit', label: 'Kayıt ol' },
];

export function AuthCard({ onEmailAuth, onGoogleSignIn, busy, notice }: AuthCardProps) {
  const [mode, setMode] = useState<AuthMode>('giris');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [info, setInfo] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInfo(null);
    const message = await onEmailAuth({ mode, name, email, password });
    if (message) setInfo(message);
  };

  const inputCls =
    'w-full h-11 rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500';

  return (
    <div id="giris" className="bg-white text-slate-900 rounded-2xl shadow-2xl shadow-blue-950/30 ring-1 ring-black/5 p-6 sm:p-7 scroll-mt-24">
      {mode !== 'sifre' ? (
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 mb-5">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setMode(tab.id);
                setInfo(null);
              }}
              className={`h-9 rounded-lg text-sm font-semibold ${
                mode === tab.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      ) : (
        <div className="mb-5">
          <h2 className="font-display text-lg font-semibold">Şifremi unuttum</h2>
          <p className="text-sm text-slate-500 mt-1">
            E-postanı yaz, şifreni yenilemen için bir bağlantı gönderelim.
          </p>
        </div>
      )}

      <form onSubmit={submit} className="space-y-3">
        {mode === 'kayit' && (
          <label className="block">
            <span className="text-xs font-medium text-slate-600">Ad soyad</span>
            <input
              type="text"
              required
              minLength={2}
              maxLength={80}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Örn. Ayşe Yılmaz"
              className={`${inputCls} mt-1`}
            />
          </label>
        )}

        <label className="block">
          <span className="text-xs font-medium text-slate-600">E-posta</span>
          <input
            type="email"
            required
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ornek@gmail.com"
            className={`${inputCls} mt-1`}
          />
        </label>

        {mode !== 'sifre' && (
          <label className="block">
            <span className="text-xs font-medium text-slate-600">Şifre</span>
            <div className="relative mt-1">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete={mode === 'kayit' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'kayit' ? 'En az 6 karakter' : 'Şifreniz'}
                className={`${inputCls} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </label>
        )}

        {(notice || info) && (
          <p
            className={`text-sm rounded-lg px-3.5 py-2.5 border ${
              info && !notice
                ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
                : 'text-red-800 bg-red-50 border-red-200'
            }`}
          >
            {notice || info}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 shadow-sm shadow-blue-600/20"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
          {mode === 'giris' ? 'Giriş yap' : mode === 'kayit' ? 'Hesap oluştur' : 'Bağlantı gönder'}
        </button>
      </form>

      <div className="mt-4 flex items-center justify-between text-sm">
        {mode === 'sifre' ? (
          <button
            type="button"
            onClick={() => {
              setMode('giris');
              setInfo(null);
            }}
            className="text-blue-700 font-medium hover:underline"
          >
            ← Girişe dön
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setMode('sifre');
              setInfo(null);
            }}
            className="text-blue-700 font-medium hover:underline"
          >
            Şifremi unuttum
          </button>
        )}
        {mode === 'kayit' && (
          <span className="text-xs text-slate-500">Kayıttan sonra e-postanı doğrulaman gerekir.</span>
        )}
      </div>

      <div className="mt-5 pt-4 border-t border-slate-100">
        <button
          type="button"
          onClick={onGoogleSignIn}
          disabled={busy}
          className="w-full text-xs text-slate-500 hover:text-slate-800"
        >
          Koordinatör girişi: Google hesabıyla devam et
        </button>
      </div>
    </div>
  );
}
