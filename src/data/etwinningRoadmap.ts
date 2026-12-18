import type { MemberRole, TaskPriority, TaskStatus, WorkPackage } from '../types';

export interface PartnerSchoolProfile {
  id: string;
  name: string;
  country: 'İtalya' | 'Türkiye';
  groupLabel: string;
  ageRange: string;
  studentCount: number;
  roleLabel: string;
}

export const PARTNER_SCHOOLS: PartnerSchoolProfile[] = [
  {
    id: 'school_it_frattamaggiore',
    name: 'Istituto Comprensivo Frattamaggiore 2 Capasso - Mazzini',
    country: 'İtalya',
    groupLabel: 'Grup A',
    ageRange: '9–10 yaş',
    studentCount: 33,
    roleLabel: 'Kurucu Ortak (Napoli)',
  },
  {
    id: 'school_tr_kizilpinar',
    name: 'Kızılpınar Çok Programlı Anadolu Lisesi',
    country: 'Türkiye',
    groupLabel: 'Grup B',
    ageRange: '13–17 yaş',
    studentCount: 6,
    roleLabel: 'TR Koordinatör / Üst Sınıf',
  },
  {
    id: 'school_tr_cerkezkoy',
    name: 'Çerkezköy Ortaokulu',
    country: 'Türkiye',
    groupLabel: 'Grup C',
    ageRange: '10–11 yaş',
    studentCount: 8,
    roleLabel: 'Ortaokul Ortağı',
  },
  {
    id: 'school_tr_dincer_ersoy',
    name: 'Şehit Dinçer Ersoy İlkokulu',
    country: 'Türkiye',
    groupLabel: 'Grup D',
    ageRange: '9–10 yaş',
    studentCount: 10,
    roleLabel: 'İlkokul Ortağı',
  },
];

export interface RoadmapRosterSeed {
  id: string;
  displayName: string;
  branch: string;
  school: string;
  role: MemberRole;
}

export const ROADMAP_ROSTER_SEEDS: RoadmapRosterSeed[] = [
  {
    id: 'roster_it_frattamaggiore',
    displayName: 'İtalyan Kurucu Ekip (Napoli)',
    branch: 'Kurucu Ortak · İspanyolca / İngilizce',
    school: 'IC Frattamaggiore 2 Capasso - Mazzini',
    role: 'teacher',
  },
  {
    id: 'roster_tr_kizilpinar',
    displayName: 'Kızılpınar ÇPAL Ekibi',
    branch: 'Grup B (13–17 yaş) · Maket & Dijital',
    school: 'Kızılpınar Çok Programlı Anadolu Lisesi',
    role: 'teacher',
  },
  {
    id: 'roster_tr_cerkezkoy',
    displayName: 'Çerkezköy Ortaokulu Ekibi',
    branch: 'Grup C (10–11 yaş)',
    school: 'Çerkezköy Ortaokulu',
    role: 'teacher',
  },
  {
    id: 'roster_tr_dincer_ersoy',
    displayName: 'Şehit Dinçer Ersoy İlkokulu Ekibi',
    branch: 'Grup D (9–10 yaş)',
    school: 'Şehit Dinçer Ersoy İlkokulu',
    role: 'teacher',
  },
];

export interface RoadmapTaskSeed {
  title: string;
  description: string;
  workPackage: WorkPackage;
  priority: TaskPriority;
  assigneeId: string;
  assigneeName: string;
  startDate: string;
  dueDate: string;
  points: number;
  deliverableNote: string;
  /** Optional starting status when the task is seeded (defaults to 'bekliyor'). */
  status?: TaskStatus;
  /** Optional starting progress 0-100 (defaults to 0). */
  progress?: number;
}

/** Where every roadmap step below was taken from. */
export const ROADMAP_SOURCE_LABEL =
  "Kaynak: Drive – eTWINNING PROJESİ ORTAK ÇALIŞMA YOL HARİTASI VE İLERLEME KONTROL LİSTESİ";

/** Official project title as approved on the European School Education Platform (18 Aralık 2026). */
export const ETWINNING_PROJECT_TITLE =
  'From the Dardanelles to the Gulf of Naples: Sailing with Ulysses, Troy and Parthenope';

export const ETWINNING_ROADMAP_TASKS: RoadmapTaskSeed[] = [
  // HAZIRLIK VE KURULUM AŞAMASI (20 Ocak Öncesi)
  {
    title: 'Hazırlık Adım 1: ESEP / TwinSpace proje onayı ve ortak öğretmen ekleme',
    description:
      'ESEP / TwinSpace üzerinde proje başvurusunun onaylanması, tüm ortak öğretmenlerin ve danışmanların sisteme eklenmesi. | Hedef Grup: Tüm Ortaklar | Sorumlu: Kurucu (İtalya) & Tüm Ortak Öğretmenler',
    workPackage: 'hazirlik',
    priority: 'kritik',
    assigneeId: 'roster_it_frattamaggiore',
    assigneeName: 'İtalyan Kurucu Ekip (Napoli)',
    startDate: '2026-12-18',
    dueDate: '2026-12-26',
    points: 50,
    deliverableNote:
      'Beklenen Çıktı: Aktif TwinSpace alanı · Durum: Proje 18 Aralık 2026’da Ulusal Destek Servisi tarafından onaylandı (ESEP onay e-postası, Tiziana Manzo iletti); ortak öğretmenlerin eklenmesi sürüyor.',
    status: 'devam_ediyor',
    progress: 50,
  },
  {
    title: 'Hazırlık Adım 2: Öğrenci seçimi (Grup A, B, C, D) ve KVKK / veli izinleri',
    description:
      'Öğrenci seçiminin tamamlanması (57 öğrenci: Grup A 33, Grup B 6, Grup C 8, Grup D 10) ve veli izin / KVKK onay belgelerinin toplanması. | Hedef Grup: Grup A, B, C, D | Sorumlu: Her Okul Kendi Öğrencileri İçin',
    workPackage: 'hazirlik',
    priority: 'kritik',
    assigneeId: 'roster_tr_dincer_ersoy',
    assigneeName: 'Şehit Dinçer Ersoy İlkokulu Ekibi',
    startDate: '2026-12-18',
    dueDate: '2026-12-30',
    points: 50,
    deliverableNote: 'Beklenen Çıktı: İmzalı veli izin ve KVKK formları',
  },
  {
    title: 'Hazırlık Adım 3: Öğrenci TwinSpace hesapları ve ilk Zoom planlama toplantısı',
    description:
      'Öğrencilerin TwinSpace hesaplarının açılması ve öğretmenler arası ilk çevrimiçi Zoom planlama toplantısının gerçekleştirilmesi. | Hedef Grup: Tüm Ortaklar | Sorumlu: Tüm Ortak Öğretmenler',
    workPackage: 'hazirlik',
    priority: 'yuksek',
    assigneeId: 'roster_tr_kizilpinar',
    assigneeName: 'Kızılpınar ÇPAL Ekibi',
    startDate: '2026-12-22',
    dueDate: '2027-01-10',
    points: 40,
    deliverableNote: 'Beklenen Çıktı: Toplantı notları ve görev dağılımı',
  },
  {
    title: 'Hazırlık Adım 4: Ortak proje logosu ve Canva poster tasarımı',
    description:
      'Ortak proje logosu ve poster tasarımının Canva üzerinden hazırlanarak TwinSpace ana sayfasına yüklenmesi. | Hedef Grup: Grup B & C | Sorumlu: Ortak Okullar (Görev Paylaşımı)',
    workPackage: 'hazirlik',
    priority: 'orta',
    assigneeId: 'roster_tr_cerkezkoy',
    assigneeName: 'Çerkezköy Ortaokulu Ekibi',
    startDate: '2026-12-26',
    dueDate: '2027-01-18',
    points: 35,
    deliverableNote: 'Beklenen Çıktı: Proje logosu ve afişi (TwinSpace ana sayfası)',
  },

  // 1. AŞAMA: TANIŞMA VE MİTOLOJİNİN COĞRAFYASI (20 Ocak İtibarıyla)
  {
    title: '1. Aşama – Adım 1: e-Güvenlik kurallarına uygun sınıf ve şehir tanıtımları',
    description:
      'Çerkezköy / Çanakkale Boğazı ve Napoli / Körfez tanıtımları için e-Güvenlik kurallarına uygun tanıtım materyallerinin hazırlanması. | Hedef Grup: Grup A & B | Sorumlu: Tüm Ortak Öğretmenler',
    workPackage: 'asama_1',
    priority: 'yuksek',
    assigneeId: 'roster_tr_cerkezkoy',
    assigneeName: 'Çerkezköy Ortaokulu Ekibi',
    startDate: '2027-01-20',
    dueDate: '2027-01-31',
    points: 40,
    deliverableNote: 'Beklenen Çıktı: TwinSpace tanıtım sayfaları',
  },
  {
    title: '1. Aşama – Adım 2: Kısa İngilizce tanışma videoları ve 4 dilli kartpostallar',
    description:
      "10 yaş grubu öğrencilerin İngilizce kısa tanıtım videoları çekmesi ve 4 dilde ('Ciao / Hola / Hello / Merhaba') kartpostallar tasarlaması. | Hedef Grup: Grup A & D (9-10 yaş) | Sorumlu: Şehit Dinçer Ersoy İlkokulu & İtalyan İlkokul Grubu",
    workPackage: 'asama_1',
    priority: 'yuksek',
    assigneeId: 'roster_tr_dincer_ersoy',
    assigneeName: 'Şehit Dinçer Ersoy İlkokulu Ekibi',
    startDate: '2027-01-20',
    dueDate: '2027-02-07',
    points: 45,
    deliverableNote: 'Beklenen Çıktı: 4 dilli dijital kartpostal galerisi ve videolar',
  },
  {
    title: '1. Aşama – Adım 3: Google My Maps / Padlet etkileşimli Ulysses rotası haritası',
    description:
      'Truva, Çanakkale Boğazı, Ege Denizi ve Campania kıyılarının harita üzerinde incelenmesi; 4 dilde coğrafi anahtar kelimeler içeren etkileşimli Ulysses rotası haritasının oluşturulması. | Hedef Grup: Grup B (13-17 yaş) | Sorumlu: Kızılpınar ÇPAL & Ortaokul (IT)',
    workPackage: 'asama_1',
    priority: 'kritik',
    assigneeId: 'roster_tr_kizilpinar',
    assigneeName: 'Kızılpınar ÇPAL Ekibi',
    startDate: '2027-01-22',
    dueDate: '2027-02-15',
    points: 60,
    deliverableNote: 'Beklenen Çıktı: Google My Maps / Padlet Etkileşimli Harita',
  },

  // 2. AŞAMA: TRUVA, ULYSSES VE TAHTA AT (20 Şubat İtibarıyla)
  {
    title: '2. Aşama – Adım 1: Truva kuşatması ve Ulysses hikâyeleştirilmiş İngilizce sunumu',
    description:
      "Truva kuşatmasının ve Ulysses'in zekice planının hikâyeleştirilerek aktarılması; basit İngilizce resimli Canva sunumunun paylaşılması. | Hedef Grup: Grup A & B | Sorumlu: Kızılpınar ÇPAL & Ortak Öğretmenler",
    workPackage: 'asama_2',
    priority: 'orta',
    assigneeId: 'roster_tr_kizilpinar',
    assigneeName: 'Kızılpınar ÇPAL Ekibi',
    startDate: '2027-02-20',
    dueDate: '2027-02-28',
    points: 40,
    deliverableNote: 'Beklenen Çıktı: Canva resimli sunum dosyası',
  },
  {
    title: "2. Aşama – Adım 2: 'Yapay Zekâ ile Soft İspanyolca' 10 kelimelik sesli modül",
    description:
      'İtalyan öğretmen tarafından hazırlanan 10 anahtar kelimelik yavaş AI ses kayıtlarıyla (Narakeet / ElevenLabs / Canva AI) dinleme ve eşleştirme etkinliği. | Hedef Grup: Grup A & D (≤10 yaş) | Sorumlu: İtalyan Öğretmen & İlkokul (TR)',
    workPackage: 'asama_2',
    priority: 'yuksek',
    assigneeId: 'roster_it_frattamaggiore',
    assigneeName: 'İtalyan Kurucu Ekip (Napoli)',
    startDate: '2027-02-20',
    dueDate: '2027-03-05',
    points: 50,
    deliverableNote: 'Beklenen Çıktı: AI ses kayıtları ve eşleştirme etkinliği',
  },
  {
    title: '2. Aşama – Adım 3: 4 dilli (IT – ES – EN – TR) sesli karşılaştırmalı sözlük',
    description:
      'İtalyanca – Español – English – Türkçe 4 dilli sesli karşılaştırmalı sözlüğün ortaklaşa oluşturulması. | Hedef Grup: Grup B | Sorumlu: Kızılpınar ÇPAL (TR) & Ortaokul (IT)',
    workPackage: 'asama_2',
    priority: 'yuksek',
    assigneeId: 'roster_tr_kizilpinar',
    assigneeName: 'Kızılpınar ÇPAL Ekibi',
    startDate: '2027-02-22',
    dueDate: '2027-03-10',
    points: 50,
    deliverableNote: 'Beklenen Çıktı: TwinSpace çok dilli sesli sözlük',
  },
  {
    title: '2. Aşama – Adım 4: Fiziksel Truva Atı maketi ve dijital animasyon storyboard',
    description:
      'Fiziksel Truva Atı maketinin tasarım ve yapımına başlanması; dijital animasyon için hikâye panosunun (storyboard) çizilmesi. | Hedef Grup: Grup B (Üst Sınıf) | Sorumlu: Kızılpınar ÇPAL (3-4 Öğrenci & Danışman)',
    workPackage: 'asama_2',
    priority: 'kritik',
    assigneeId: 'roster_tr_kizilpinar',
    assigneeName: 'Kızılpınar ÇPAL Ekibi',
    startDate: '2027-02-24',
    dueDate: '2027-03-18',
    points: 65,
    deliverableNote: 'Beklenen Çıktı: Storyboard & Maket atölyesi fotoğraf günlüğü',
  },

  // 3. AŞAMA: NAPOLİ'YE DOĞRU – SİREN PARTENOPE İLE KARŞILAŞMA (20 Mart İtibarıyla)
  {
    title: '3. Aşama – Adım 1: Siren Partenope ve Napoli kuruluş efsanesi incelemesi',
    description:
      "Napoli'deki okulun rehberliğinde Siren Partenope efsanesinin ve Ulysses'in dönüşünde şehrin kuruluş hikâyesinin incelenmesi. | Hedef Grup: Grup A & B | Sorumlu: Napoli Okulu (IT) Rehberliğinde",
    workPackage: 'asama_3',
    priority: 'yuksek',
    assigneeId: 'roster_it_frattamaggiore',
    assigneeName: 'İtalyan Kurucu Ekip (Napoli)',
    startDate: '2027-03-20',
    dueDate: '2027-03-30',
    points: 45,
    deliverableNote: 'Beklenen Çıktı: Efsane anlatım sunumu / videosu',
  },
  {
    title: "3. Aşama – Adım 2: 'Kendi Sirenini ve Ulysses'in Gemisini Çiz' sanat atölyesi",
    description:
      'Sanat atölyesinin yapılması; çizimlerin İngilizce ve yavaş İspanyolca kelimelerle etiketlenerek dijital sergide paylaşılması. | Hedef Grup: Grup A & D (≤10 yaş) | Sorumlu: Şehit Dinçer Ersoy İlkokulu & İtalyan İlkokul Grubu',
    workPackage: 'asama_3',
    priority: 'orta',
    assigneeId: 'roster_tr_dincer_ersoy',
    assigneeName: 'Şehit Dinçer Ersoy İlkokulu Ekibi',
    startDate: '2027-03-22',
    dueDate: '2027-04-06',
    points: 45,
    deliverableNote: 'Beklenen Çıktı: Dijital çizim sergisi',
  },
  {
    title: '3. Aşama – Adım 3: Çok dilli Ulysses–Partenope sesli dijital çizgi romanı',
    description:
      'İtalyanca ve Türkçe ifadelerle zenginleştirilmiş, İngilizce ve AI destekli İspanyolca Ulysses–Partenope diyaloğunun okunması ve sesli canlandırılması. | Hedef Grup: Grup A & B | Sorumlu: Kızılpınar ÇPAL & Ortaokul (IT)',
    workPackage: 'asama_3',
    priority: 'kritik',
    assigneeId: 'roster_tr_kizilpinar',
    assigneeName: 'Kızılpınar ÇPAL Ekibi',
    startDate: '2027-03-25',
    dueDate: '2027-04-15',
    points: 60,
    deliverableNote: 'Beklenen Çıktı: Ortak dijital çizgi roman & Sesli hikâye kaydı',
  },

  // 4. AŞAMA: ÇOK DİLLİ YARIŞMALAR VE DİJİTAL ANİMASYON (20 Nisan İtibarıyla)
  {
    title: '4. Aşama – Adım 1: 4 dilde dijital hafıza oyunu ve resimli tombala',
    description:
      '4 dilde dijital hafıza oyunu ve resimli tombala etkinliklerinin Wordwall üzerinde hazırlanması ve sınıflarda uygulanması. | Hedef Grup: Grup A & D (≤10 yaş) | Sorumlu: İlkokul (TR) & İlkokul Grubu (IT)',
    workPackage: 'asama_4',
    priority: 'orta',
    assigneeId: 'roster_tr_dincer_ersoy',
    assigneeName: 'Şehit Dinçer Ersoy İlkokulu Ekibi',
    startDate: '2027-04-20',
    dueDate: '2027-04-30',
    points: 45,
    deliverableNote: 'Beklenen Çıktı: Wordwall / Dijital oyun linkleri',
  },
  {
    title: '4. Aşama – Adım 2: Karma ülke takımlarıyla canlı Kahoot! / Wordwall yarışması',
    description:
      'Çanakkale Boğazı coğrafyası, mitler ve 4 dilli kelime bilgisi üzerine karma ülke takımlarıyla canlı bilgi yarışması düzenlenmesi. | Hedef Grup: Grup B | Sorumlu: Kızılpınar ÇPAL (TR) & Ortaokul (IT)',
    workPackage: 'asama_4',
    priority: 'yuksek',
    assigneeId: 'roster_tr_kizilpinar',
    assigneeName: 'Kızılpınar ÇPAL Ekibi',
    startDate: '2027-04-22',
    dueDate: '2027-05-06',
    points: 55,
    deliverableNote: 'Beklenen Çıktı: Yarışma sonuç tablosu ve ekran görüntüleri',
  },
  {
    title: '4. Aşama – Adım 3: Truva Atı maket tamamlama ve seslendirmeli dijital animasyon',
    description:
      'Truva Atı fiziksel maketinin tamamlanması ve küçük yaş grubunun seslendirmelerini içeren dijital animasyonun (Tinkercad / Scratch / CoSpaces) montajlanması. | Hedef Grup: Grup B & Grup A | Sorumlu: Kızılpınar ÇPAL Üst Sınıf Grubu',
    workPackage: 'asama_4',
    priority: 'kritik',
    assigneeId: 'roster_tr_kizilpinar',
    assigneeName: 'Kızılpınar ÇPAL Ekibi',
    startDate: '2027-04-25',
    dueDate: '2027-05-15',
    points: 75,
    deliverableNote: 'Beklenen Çıktı: Truva Atı dijital animasyon videosu ve bitmiş maket',
  },

  // 5. AŞAMA: ÇEVRİMİÇİ KAPANIŞ ETKİNLİĞİ VE BAYRAK DEVRİ (20 Mayıs İtibarıyla)
  {
    title: '5. Aşama – Adım 1: Tüm ortaklarla canlı video konferans (Meet/Zoom) kapanışı',
    description:
      "İtalya'daki Haziran sınavları öncesinde tüm ortak öğretmen ve öğrencilerin katılımıyla canlı video konferans kapanış etkinliğinin gerçekleştirilmesi. | Hedef Grup: Tüm Ortaklar | Sorumlu: Tüm Ortak Öğretmenler ve Öğrenciler",
    workPackage: 'asama_5',
    priority: 'yuksek',
    assigneeId: 'roster_it_frattamaggiore',
    assigneeName: 'İtalyan Kurucu Ekip (Napoli)',
    startDate: '2027-05-20',
    dueDate: '2027-05-25',
    points: 50,
    deliverableNote: 'Beklenen Çıktı: Canlı buluşma kayıt ve fotoğrafları',
  },
  {
    title: "5. Aşama – Adım 2: Truva Atı ön gösterimi ve 'Gezgin Çantası' bayrak devri",
    description:
      "Animasyonlu Truva Atı maketinin ön gösteriminin yapılması ve Kızılpınar'a götürülecek 'Gezgin Çantası'nın (mektuplar, resimler) İtalyan öğretmenlere sembolik teslimi. | Hedef Grup: Tüm Ortaklar | Sorumlu: Napoli (IT) → Kızılpınar (TR)",
    workPackage: 'asama_5',
    priority: 'yuksek',
    assigneeId: 'roster_it_frattamaggiore',
    assigneeName: 'İtalyan Kurucu Ekip (Napoli)',
    startDate: '2027-05-20',
    dueDate: '2027-05-28',
    points: 50,
    deliverableNote: 'Beklenen Çıktı: Gezgin Çantası teslim videosu/fotoğrafı',
  },
  {
    title: '5. Aşama – Adım 3: Final değerlendirme anketleri ve çoklu ortam final e-kitabı',
    description:
      'Öğrenci, öğretmen ve veli final değerlendirme anketlerinin uygulanması; projenin çoklu ortam final e-kitabının yayınlanması. | Hedef Grup: Tüm Ortaklar | Sorumlu: Tüm Ortak Öğretmenler',
    workPackage: 'asama_5',
    priority: 'kritik',
    assigneeId: 'roster_tr_cerkezkoy',
    assigneeName: 'Çerkezköy Ortaokulu Ekibi',
    startDate: '2027-05-22',
    dueDate: '2027-05-31',
    points: 65,
    deliverableNote: 'Beklenen Çıktı: Final anket sonuçları & Çoklu ortam e-kitap',
  },

  // 6. AŞAMA: YÜZ YÜZE KAPANIŞ – TÜRKİYE ÖĞRETMEN HAREKETLİLİĞİ (Haziran)
  {
    title: '6. Aşama – Adım 1: İtalyan öğretmenlerin Kızılpınar ziyareti ve Gezgin Çantası teslimi',
    description:
      "İtalyan öğretmenlerin Kızılpınar ÇPAL ve Şehit Dinçer Ersoy İlkokulu'nu ziyareti; Napolili öğrencilerin materyallerinin ve Gezgin Çantası'nın teslim alınması. | Hedef Grup: Tüm Ortaklar | Sorumlu: Kızılpınar ÇPAL, İlkokul & İtalyan Ekip",
    workPackage: 'asama_6',
    priority: 'kritik',
    assigneeId: 'roster_tr_kizilpinar',
    assigneeName: 'Kızılpınar ÇPAL Ekibi',
    startDate: '2027-06-01',
    dueDate: '2027-06-08',
    points: 60,
    deliverableNote: 'Beklenen Çıktı: Ziyaret programı ve karşılama arşivi',
  },
  {
    title: "6. Aşama – Adım 2: Yüz yüze 'Slow İspanyolca + AI' atölyeleri ve canlı Truva Atı sergisi",
    description:
      "10 ve 12-13 yaş sınıflarıyla yüz yüze 'Slow İspanyolca + AI' atölyelerinin yapılması; fiziksel ve animasyonlu Truva Atı maketinin canlı sunumu. | Hedef Grup: Grup A, B, C, D | Sorumlu: Tüm Ortak Öğretmenler",
    workPackage: 'asama_6',
    priority: 'yuksek',
    assigneeId: 'roster_tr_dincer_ersoy',
    assigneeName: 'Şehit Dinçer Ersoy İlkokulu Ekibi',
    startDate: '2027-06-05',
    dueDate: '2027-06-12',
    points: 60,
    deliverableNote: 'Beklenen Çıktı: Atölye ve canlı sergi dokümantasyonu',
  },
  {
    title: '6. Aşama – Adım 3: Sertifika töreni, Çanakkale/Truva gezisi ve Kalite Etiketi başvurusu',
    description:
      'eTwinning sertifika töreninin düzenlenmesi, Çanakkale Boğazı / Truva bölgesine kültürel gezi ve Ulusal/Avrupa Kalite Etiketi ile Erasmus+ başvuru dosyasının tamamlanması. | Hedef Grup: Tüm Ortaklar | Sorumlu: Tüm Ortak Öğretmenler',
    workPackage: 'asama_6',
    priority: 'kritik',
    assigneeId: 'roster_tr_kizilpinar',
    assigneeName: 'Kızılpınar ÇPAL Ekibi',
    startDate: '2027-06-10',
    dueDate: '2027-06-20',
    points: 80,
    deliverableNote: 'Beklenen Çıktı: Sertifikalar & Ulusal/Avrupa Kalite Etiketi Başvurusu',
  },
];
