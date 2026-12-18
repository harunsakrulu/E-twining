import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BellRing,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileSpreadsheet,
  MapPin,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  ETWINNING_PROJECT_TITLE,
  ETWINNING_ROADMAP_TASKS,
  PARTNER_SCHOOLS,
  type RoadmapTaskSeed,
} from '../data/etwinningRoadmap';
import { WORK_PACKAGE_LABELS, type WorkPackage } from '../types';

interface SignedOutLandingProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
}

type StageState = 'gecti' | 'simdi' | 'siradaki' | 'ileride';

interface StageGroup {
  id: WorkPackage;
  label: string;
  start: string;
  end: string;
  steps: RoadmapTaskSeed[];
  state: StageState;
}

const STAGE_ORDER: WorkPackage[] = [
  'hazirlik',
  'asama_1',
  'asama_2',
  'asama_3',
  'asama_4',
  'asama_5',
  'asama_6',
];

function todayIso(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function fmt(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
}

function pickTarget(description: string): string {
  const match = description.match(/Hedef Grup:\s*([^|]+)/);
  return match ? match[1].trim() : '';
}

function pickResponsible(description: string): string {
  const match = description.match(/Sorumlu:\s*([^|]+)/);
  return match ? match[1].trim() : '';
}

function stripMeta(description: string): string {
  return description.split('|')[0].trim();
}

const STATE_BADGE: Record<StageState, { text: string; cls: string }> = {
  gecti: { text: 'Tamamlandı', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  simdi: { text: 'Şu an', cls: 'bg-blue-600 text-white ring-blue-600' },
  siradaki: { text: 'Sıradaki', cls: 'bg-amber-50 text-amber-800 ring-amber-200' },
  ileride: { text: 'İleride', cls: 'bg-slate-100 text-slate-600 ring-slate-200' },
};

const GoogleIcon = () => (
  <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="w-5 h-5 shrink-0" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    <path fill="none" d="M0 0h48v48H0z" />
  </svg>
);

export function SignedOutLanding({ onSignIn, isSigningIn, notice }: SignedOutLandingProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const today = todayIso();

  const stages = useMemo<StageGroup[]>(() => {
    const groups: StageGroup[] = STAGE_ORDER.map((id) => {
      const steps = ETWINNING_ROADMAP_TASKS.filter((t) => t.workPackage === id).sort((a, b) =>
        a.startDate.localeCompare(b.startDate)
      );
      const start = steps.reduce((min, t) => (t.startDate < min ? t.startDate : min), steps[0]?.startDate || '');
      const end = steps.reduce((max, t) => (t.dueDate > max ? t.dueDate : max), steps[0]?.dueDate || '');
      return { id, label: WORK_PACKAGE_LABELS[id], start, end, steps, state: 'ileride' as StageState };
    }).filter((g) => g.steps.length > 0);

    let nextMarked = false;
    for (const g of groups) {
      if (g.end < today) g.state = 'gecti';
      else if (g.start <= today) g.state = 'simdi';
      else if (!nextMarked) {
        g.state = 'siradaki';
        nextMarked = true;
      }
    }
    return groups;
  }, [today]);

  const totalSteps = ETWINNING_ROADMAP_TASKS.length;
  const totalStudents = PARTNER_SCHOOLS.reduce((sum, s) => sum + s.studentCount, 0);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="sticky top-0 z-30 w-full bg-white/80 backdrop-blur border-b border-slate-200 px-5 lg:px-10 h-16 flex items-center justify-between gap-6">
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
          Twin2Erasmus
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <a href="#takvim" className="hover:text-slate-900 whitespace-nowrap">Proje Takvimi</a>
          <a href="#okullar" className="hover:text-slate-900 whitespace-nowrap">Ortak Okullar</a>
          <a href="#ozellikler" className="hover:text-slate-900 whitespace-nowrap">Çalışma Alanı</a>
        </nav>
        <button
          type="button"
          onClick={onSignIn}
          disabled={isSigningIn}
          className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap disabled:opacity-60 shadow-sm shadow-blue-600/20"
        >
          {isSigningIn ? 'Bağlanıyor...' : 'Giriş Yap'}
        </button>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden bg-gradient-to-br from-blue-700 via-indigo-700 to-sky-600 text-white">
          <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_20%_20%,white,transparent_40%),radial-gradient(circle_at_80%_60%,white,transparent_35%)]" />
          <div className="relative max-w-6xl mx-auto px-5 lg:px-10 pt-14 pb-20 lg:pt-20 lg:pb-24 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 animate-fade-in">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 ring-1 ring-white/30 px-3 py-1 text-xs font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                eTwinning projesi 18 Aralık 2026’da onaylandı
              </span>
              <h1
                className="font-display mt-5 text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-[1.1]"
                style={{ textWrap: 'balance' }}
              >
                {ETWINNING_PROJECT_TITLE}
              </h1>
              <p className="mt-5 text-base sm:text-lg text-blue-50/90 leading-relaxed max-w-2xl">
                Çanakkale Boğazı’ndan Napoli Körfezi’ne: Ulysses, Truva ve Partenope izinde 4 okul, {totalStudents} öğrenci ve {totalSteps} adımlık ortak çalışma takvimi.
              </p>
              <div className="mt-8 flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={isSigningIn}
                  className="inline-flex items-center justify-center gap-3 h-12 px-6 rounded-xl bg-white text-slate-900 font-semibold shadow-lg shadow-blue-900/20 hover:bg-blue-50 disabled:opacity-70"
                >
                  <GoogleIcon />
                  {isSigningIn ? 'Google ile bağlanılıyor...' : 'Google ile Giriş Yap'}
                </button>
                <a
                  href="#takvim"
                  className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-xl ring-1 ring-white/40 text-white font-semibold hover:bg-white/10"
                >
                  Proje takvimini gör
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>
              {notice && (
                <p className="mt-5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg px-4 py-3 max-w-xl">
                  {notice}
                </p>
              )}
            </div>
            <div className="lg:col-span-5 hidden lg:block">
              <div className="rounded-2xl overflow-hidden ring-1 ring-white/30 shadow-2xl shadow-blue-950/30 bg-white/10 aspect-[4/3]">
                {!imgFailed ? (
                  <img
                    src="./src/assets/images/erasmus_workspace_editorial_1797624266287.jpg"
                    alt="Avrupa eğitim projeleri planlayan öğretmenler"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Calendar className="w-12 h-12 text-white/80" />
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Partner schools */}
        <section id="okullar" className="max-w-6xl mx-auto px-5 lg:px-10 -mt-10 relative z-10 scroll-mt-24">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {PARTNER_SCHOOLS.map((school) => (
              <div
                key={school.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-blue-700 bg-blue-50 rounded-full px-2.5 py-0.5">
                    {school.groupLabel}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                    <MapPin className="w-3.5 h-3.5" />
                    {school.country}
                  </span>
                </div>
                <p className="mt-3 font-display text-sm font-semibold text-slate-900 leading-snug line-clamp-2">
                  {school.name}
                </p>
                <p className="mt-2 text-xs text-slate-500 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  {school.studentCount} öğrenci · {school.ageRange}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Public roadmap / calendar */}
        <section id="takvim" className="max-w-6xl mx-auto px-5 lg:px-10 py-14 lg:py-20 scroll-mt-20">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Proje Takvimi</p>
              <h2 className="font-display mt-1 text-2xl lg:text-3xl font-bold text-slate-900 tracking-tight">
                Aşama aşama ortak çalışma planı
              </h2>
            </div>
            <p className="text-sm text-slate-500 max-w-sm">
              Ortak çalışma yol haritası belgesinden alındı. Görevlerin güncel durumu giriş yaptıktan sonra panoda görünür.
            </p>
          </div>

          <ol className="relative space-y-4 before:absolute before:left-[15px] before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
            {stages.map((stage, idx) => {
              const badge = STATE_BADGE[stage.state];
              const highlighted = stage.state === 'simdi' || stage.state === 'siradaki';
              return (
                <li key={stage.id} className="relative pl-12">
                  <span
                    className={`absolute left-0 top-5 w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ring-4 ring-slate-50 ${
                      stage.state === 'gecti'
                        ? 'bg-emerald-500 text-white'
                        : highlighted
                          ? 'bg-blue-600 text-white'
                          : 'bg-white text-slate-500 border border-slate-300'
                    }`}
                  >
                    {stage.state === 'gecti' ? <CheckCircle2 className="w-4 h-4" /> : idx}
                  </span>
                  <details
                    open={highlighted}
                    className={`bg-white rounded-2xl border transition-shadow ${
                      highlighted ? 'border-blue-200 shadow-md shadow-blue-600/5' : 'border-slate-200 hover:shadow-sm'
                    }`}
                  >
                    <summary className="flex items-center justify-between gap-4 p-5">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`text-[11px] font-semibold rounded-full px-2 py-0.5 ring-1 ${badge.cls}`}>
                            {badge.text}
                          </span>
                          <span className="text-xs text-slate-500 inline-flex items-center gap-1 tabular-nums">
                            <Clock className="w-3.5 h-3.5" />
                            {fmt(stage.start)} – {fmt(stage.end)}
                          </span>
                        </div>
                        <h3 className="font-display mt-1.5 text-base font-semibold text-slate-900 leading-snug">
                          {stage.label}
                        </h3>
                      </div>
                      <span className="shrink-0 flex items-center gap-2 text-xs text-slate-500">
                        {stage.steps.length} adım
                        <ChevronDown className="details-chevron w-4 h-4 transition-transform" />
                      </span>
                    </summary>
                    <ul className="px-5 pb-5 space-y-3">
                      {stage.steps.map((step) => {
                        const target = pickTarget(step.description);
                        const responsible = pickResponsible(step.description);
                        const done = step.status === 'tamamlandi';
                        const started = step.status === 'devam_ediyor';
                        return (
                          <li key={step.title} className="rounded-xl bg-slate-50 border border-slate-100 p-4">
                            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                              <p className="text-sm font-semibold text-slate-900 leading-snug">
                                {step.title.replace(/^.*?Adım \d+:\s*/, '')}
                              </p>
                              <span className="shrink-0 text-xs font-medium text-slate-600 tabular-nums">
                                {fmt(step.startDate)} – {fmt(step.dueDate)}
                              </span>
                            </div>
                            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{stripMeta(step.description)}</p>
                            <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px]">
                              {(done || started) && (
                                <span
                                  className={`rounded-full px-2 py-0.5 font-semibold ${
                                    done ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'
                                  }`}
                                >
                                  {done ? 'Tamamlandı' : 'Devam ediyor'}
                                </span>
                              )}
                              {target && (
                                <span className="rounded-full bg-white border border-slate-200 px-2 py-0.5 text-slate-600">
                                  {target}
                                </span>
                              )}
                              {responsible && (
                                <span className="rounded-full bg-white border border-slate-200 px-2 py-0.5 text-slate-600">
                                  {responsible}
                                </span>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </details>
                </li>
              );
            })}
          </ol>
        </section>

        {/* Workspace features */}
        <section id="ozellikler" className="bg-white border-t border-slate-200 scroll-mt-20">
          <div className="max-w-6xl mx-auto px-5 lg:px-10 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                icon: FileSpreadsheet,
                title: 'Görev panosu',
                text: 'Her adım bir görev kartı: sorumlu okul, tarih, ilerleme ve teslim notu tek yerde.',
              },
              {
                icon: Calendar,
                title: 'Takvim',
                text: 'Teslim tarihlerini aylık takvimde görün, isterseniz Google Takvim’e ekleyin.',
              },
              {
                icon: BellRing,
                title: 'Gecikme uyarıları',
                text: 'Tarihi yaklaşan ve geçen görevler otomatik olarak işaretlenir.',
              },
              {
                icon: ShieldCheck,
                title: 'Skor ve raporlar',
                text: 'Okul ekiplerinin ilerlemesi ve yazdırılabilir raporlar.',
              },
            ].map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-2xl p-6 bg-slate-50 border border-slate-100">
                <span className="inline-flex w-10 h-10 items-center justify-center rounded-xl bg-blue-600/10 text-blue-700 mb-4">
                  <Icon className="w-5 h-5" />
                </span>
                <h2 className="font-display text-sm font-semibold text-slate-900 mb-1.5">{title}</h2>
                <p className="text-sm text-slate-600 leading-relaxed">{text}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-5 lg:px-10 py-6 text-xs text-slate-500 flex flex-col sm:flex-row gap-2 sm:items-center sm:justify-between">
          <span>Twin2Erasmus · eTwinning proje takip alanı</span>
          <span>Google bağlantısı yalnızca seçtiğiniz Drive dosyasını okumak ve onayladığınız görevleri Takvim’e eklemek için kullanılır.</span>
        </div>
      </footer>
    </div>
  );
}
