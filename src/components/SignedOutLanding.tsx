import { useState } from 'react';
import { Calendar, FileSpreadsheet, ShieldCheck, BellRing } from 'lucide-react';

interface SignedOutLandingProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
}

export function SignedOutLanding({
  onSignIn,
  isSigningIn,
  notice,
}: SignedOutLandingProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="w-full bg-white border-b border-slate-200 px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          Twin2Erasmus
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <a href="#ozellikler" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            İş Bölüşümü
          </a>
          <a href="#ozellikler" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Google Drive Aktarımı
          </a>
          <a href="#ozellikler" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Takvim ve Uyarılar
          </a>
          <a href="#ozellikler" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Skor ve Raporlar
          </a>
        </nav>
        <div className="shrink-0">
          <button
            type="button"
            onClick={onSignIn}
            disabled={isSigningIn}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {isSigningIn ? 'Bağlanıyor...' : 'Giriş Yap'}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 lg:px-10 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between bg-white border border-slate-200 rounded-xl p-8 lg:p-10">
            <div>
              <p className="text-xs font-medium text-slate-500 mb-3">
                eTwinning&apos;den Erasmus+&apos;a Aralık Başvuru Hazırlığı · Öğretmen Ekibi Çalışma Alanı
              </p>
              <h1
                className="font-display text-3xl lg:text-4xl font-bold text-slate-900 tracking-tight leading-tight mb-4"
                style={{ textWrap: 'balance' }}
              >
                Proje görevlerini tek merkezden planlayın ve anlık takip edin
              </h1>
              <p className="text-base text-slate-600 leading-relaxed mb-8">
                Google hesabınızla bağlanarak Drive&apos;daki eTwinning çalışma programınızı doğrudan görev panosuna aktarın, öğretmenler arası iş bölüşümünü yönetin, son tarihleri Google Takvim ile eşitleyin ve geciken görevler için otomatik uyarılar oluşturun.
              </p>

              <div className="mb-6">
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={isSigningIn}
                  className="gsi-material-button w-full sm:w-auto"
                >
                  <svg
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 48 48"
                    className="w-5 h-5 shrink-0"
                    aria-hidden="true"
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                    <path fill="none" d="M0 0h48v48H0z" />
                  </svg>
                  <span>{isSigningIn ? 'Google ile bağlanılıyor...' : 'Google ile Giriş Yap'}</span>
                </button>
              </div>

              {notice && (
                <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3 mb-4">
                  {notice}
                </p>
              )}
            </div>

            <p className="text-xs text-slate-500 pt-6 border-t border-slate-200">
              Bağlantı izni yalnızca seçtiğiniz Google Drive çalışma programını okumak ve onay verdiğiniz görevleri Google Takvim&apos;e aktarmak için kullanılır.
            </p>
          </div>

          <div className="lg:col-span-6 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[300px]">
            {!imgFailed ? (
              <img
                src="./src/assets/images/erasmus_workspace_editorial_1797624266287.jpg"
                alt="Avrupa eğitim projeleri planlayan öğretmen çalışma masası"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-10 bg-slate-100 text-slate-600 text-center">
                <Calendar className="w-10 h-10 text-blue-700 mb-3" />
                <p className="font-display font-semibold text-slate-900">
                  Twin2Erasmus Çalışma Alanı
                </p>
                <p className="text-sm text-slate-500 mt-1">
                  Aralık ayı Erasmus+ başvuru planlama ve öğretmen koordinasyon panosu
                </p>
              </div>
            )}
          </div>
        </div>

        <section
          id="ozellikler"
          className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6"
        >
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <FileSpreadsheet className="w-5 h-5 text-blue-700 mb-3" />
            <h2 className="font-display text-sm font-semibold text-slate-900 mb-1.5">
              Google Drive Program Aktarımı
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Drive&apos;a yüklediğiniz eTwinning çalışma programını okuyun, tarihleri ve iş paketlerini otomatik ayrıştırıp panoya aktarın.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <Calendar className="w-5 h-5 text-blue-700 mb-3" />
            <h2 className="font-display text-sm font-semibold text-slate-900 mb-1.5">
              Google Takvim Entegrasyonu
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Proje teslim tarihlerini etkileşimli aylık takvimde izleyin, onayınızla Google Takvim etkinliklerine ekleyin veya .ics dışa aktarın.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <BellRing className="w-5 h-5 text-blue-700 mb-3" />
            <h2 className="font-display text-sm font-semibold text-slate-900 mb-1.5">
              Otomatik Gecikme Uyarıları
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Son tarihi yaklaşan veya geçen görevler anlık tespit edilir; koordinatör ve ilgili öğretmen için otomatik uyarı kayıtları oluşturulur.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <ShieldCheck className="w-5 h-5 text-blue-700 mb-3" />
            <h2 className="font-display text-sm font-semibold text-slate-900 mb-1.5">
              Admin Takibi, Skor ve Raporlama
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Admin tarafından eklenen görevler zamanında teslim performansına göre öğretmen skorlarını üretir ve yazdırılabilir / Excel raporları sunar.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
