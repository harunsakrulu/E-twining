import React, { useEffect, useMemo, useState } from 'react';
import { Award, Plus, Shield, Trash2, UserCheck, UserX } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  type MemberRole,
  type ProjectMember,
  type ProjectTask,
} from '../types';
import { computeTeacherScores, getTodayIso } from '../lib/scoring';

interface ScoresAndTeamViewProps {
  members: ProjectMember[];
  tasks: ProjectTask[];
  isAdmin: boolean;
  currentUid: string;
  onAddRosterMember: (input: {
    displayName: string;
    branch: string;
    school: string;
    role: MemberRole;
  }) => Promise<void>;
  onUpdateMemberAdmin: (
    memberId: string,
    updates: {
      branch?: string;
      school?: string;
      role?: MemberRole;
      bonusScore?: number;
      active?: boolean;
    }
  ) => Promise<void>;
  onUpdateOwnProfile: (updates: {
    displayName: string;
    branch: string;
    school: string;
  }) => Promise<void>;
  onDeleteMember: (member: ProjectMember) => void;
}

export function ScoresAndTeamView({
  members,
  tasks,
  isAdmin,
  currentUid,
  onAddRosterMember,
  onUpdateMemberAdmin,
  onUpdateOwnProfile,
  onDeleteMember,
}: ScoresAndTeamViewProps) {
  const today = getTodayIso();
  const scoreRows = useMemo(
    () => computeTeacherScores(members, tasks, today),
    [members, tasks, today]
  );

  const [newName, setNewName] = useState('');
  const [newBranch, setNewBranch] = useState('');
  const [newSchool, setNewSchool] = useState('');
  const [adding, setAdding] = useState(false);

  const myMember = members.find((m) => m.id === currentUid);
  const [editMyName, setEditMyName] = useState(myMember?.displayName || '');
  const [editMyBranch, setEditMyBranch] = useState(myMember?.branch || '');
  const [editMySchool, setEditMySchool] = useState(myMember?.school || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  useEffect(() => {
    if (!myMember) return;
    setEditMyName(myMember.displayName || '');
    setEditMyBranch(myMember.branch || '');
    setEditMySchool(myMember.school || '');
  }, [myMember?.id, myMember?.displayName, myMember?.branch, myMember?.school]);

  const handleAddTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newName.trim().length < 2) return;
    setAdding(true);
    try {
      await onAddRosterMember({
        displayName: newName.trim(),
        branch: newBranch.trim() || 'Öğretmen',
        school: newSchool.trim(),
        role: 'teacher',
      });
      setNewName('');
      setNewBranch('');
      setNewSchool('');
    } finally {
      setAdding(false);
    }
  };

  const handleSaveOwnProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editMyName.trim().length < 2) return;
    setSavingProfile(true);
    setProfileSaved(false);
    try {
      await onUpdateOwnProfile({
        displayName: editMyName.trim(),
        branch: editMyBranch.trim(),
        school: editMySchool.trim(),
      });
      setProfileSaved(true);
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Scoring Methodology Explanation */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Öğretmen Performans ve Skor Tablosu
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Skorlar görev puanları ve teslim zamanlamasına göre anlık hesaplanır: Zamanında teslim <span className="font-mono-tabular font-semibold text-slate-900">%100</span> · 2+ gün erken teslim <span className="font-mono-tabular font-semibold text-emerald-700">+%20 bonus</span> · Geç teslim <span className="font-mono-tabular font-semibold text-amber-700">%60</span> · Açık geciken görev <span className="font-mono-tabular font-semibold text-red-700">-10 puan</span>.
          </p>
        </div>
        <span className="font-mono-tabular text-xs font-medium text-slate-500">
          {scoreRows.length} aktif öğretmen
        </span>
      </div>

      {/* Leaderboard Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
              <th className="py-3 px-4 w-14">Sıra</th>
              <th className="py-3 px-4">Öğretmen / Branş</th>
              <th className="py-3 px-4 text-right">Atanan</th>
              <th className="py-3 px-4 text-right">Tamamlanan</th>
              <th className="py-3 px-4 text-right">Zamanında Oran</th>
              <th className="py-3 px-4 text-right">Geciken</th>
              <th className="py-3 px-4 text-right">Erken / Ek Puan</th>
              <th className="py-3 px-4 text-right">Toplam Skor</th>
              {isAdmin && <th className="py-3 px-4 text-right">Koordinatör İşlemleri</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-sm">
            {scoreRows.map((row) => (
              <tr key={row.member.id} className="hover:bg-slate-50/70">
                <td className="py-3.5 px-4 font-mono-tabular text-xs font-semibold text-slate-500">
                  #{row.rank}
                </td>
                <td className="py-3.5 px-4">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-900">
                      {row.member.displayName}
                    </span>
                    {row.member.role === 'admin' && (
                      <span className="text-[11px] font-medium text-blue-700">
                        · Admin
                      </span>
                    )}
                    {row.member.id === currentUid && (
                      <span className="text-[11px] text-slate-400">· Siz</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    {row.member.branch || 'Branş belirtilmedi'}
                    {row.member.school ? ` · ${row.member.school}` : ''}
                  </p>
                </td>
                <td className="py-3.5 px-4 text-right font-mono-tabular text-xs text-slate-700">
                  {row.assignedCount}
                </td>
                <td className="py-3.5 px-4 text-right font-mono-tabular text-xs text-slate-900 font-medium">
                  {row.completedCount}
                </td>
                <td className="py-3.5 px-4 text-right font-mono-tabular text-xs">
                  <span
                    className={
                      row.completedCount === 0
                        ? 'text-slate-400'
                        : row.onTimeRate >= 80
                          ? 'text-emerald-700 font-semibold'
                          : row.onTimeRate >= 50
                            ? 'text-amber-700 font-semibold'
                            : 'text-red-700 font-semibold'
                    }
                  >
                    {row.completedCount > 0 ? `%${row.onTimeRate}` : '—'}
                  </span>
                </td>
                <td className="py-3.5 px-4 text-right font-mono-tabular text-xs">
                  <span
                    className={
                      row.activeOverdueCount > 0
                        ? 'text-red-700 font-semibold'
                        : 'text-slate-400'
                    }
                  >
                    {row.activeOverdueCount}
                  </span>
                </td>
                <td className="py-3.5 px-4 text-right font-mono-tabular text-xs text-slate-600">
                  +{row.earlyBonusPoints + row.bonusScore}
                  {row.overduePenaltyPoints > 0 && (
                    <span className="text-red-600 ml-1">
                      (-{row.overduePenaltyPoints})
                    </span>
                  )}
                </td>
                <td className="py-3.5 px-4 text-right font-mono-tabular text-base font-bold text-slate-900">
                  {row.totalScore}
                </td>
                {isAdmin && (
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateMemberAdmin(row.member.id, {
                            bonusScore: row.member.bonusScore + 15,
                          })
                        }
                        title="+15 Koordinatör Katkı Puanı Ekle"
                        className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md"
                      >
                        <Award className="w-3.5 h-3.5" />
                        +15p
                      </button>

                      {row.member.id !== currentUid && !row.member.id.startsWith('teacher_') && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateMemberAdmin(row.member.id, {
                              role: row.member.role === 'admin' ? 'teacher' : 'admin',
                            })
                          }
                          title={
                            row.member.role === 'admin'
                              ? 'Admin yetkisini kaldır'
                              : 'Admin yetkisi ver'
                          }
                          className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-slate-100 rounded-md"
                        >
                          <Shield className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {row.member.id !== currentUid && (
                        <button
                          type="button"
                          onClick={() => onDeleteMember(row.member)}
                          title="Üyeyi çıkar"
                          className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Bottom Split: Admin Add Teacher Form + Own Profile Update */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {isAdmin && (
          <form
            onSubmit={handleAddTeacher}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Ekibe Öğretmen Ekle (İş Bölüşümü Listesi)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Henüz Google ile giriş yapmamış öğretmenleri de listeye ekleyip hemen görev ataması yapabilirsiniz.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Ad Soyad
                </label>
                <input
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.MEMBER_NAME_MAX}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Örn: Ayşe Yılmaz"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Branş
                </label>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.MEMBER_BRANCH_MAX}
                  value={newBranch}
                  onChange={(e) => setNewBranch(e.target.value)}
                  placeholder="Örn: İngilizce Öğretmeni"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Okul / Birim (İsteğe bağlı)
              </label>
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.MEMBER_SCHOOL_MAX}
                value={newSchool}
                onChange={(e) => setNewSchool(e.target.value)}
                placeholder="Örn: Atatürk Anadolu Lisesi"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              disabled={adding}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              {adding ? 'Ekleniyor...' : 'Öğretmeni Listeye Ekle'}
            </button>
          </form>
        )}

        {myMember && (
          <form
            onSubmit={handleSaveOwnProfile}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Kendi Öğretmen Profilim
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Panoda ve raporlarda görünecek ad, branş ve okul bilginizi güncelleyebilirsiniz.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Görünen Ad
                </label>
                <input
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.MEMBER_NAME_MAX}
                  value={editMyName}
                  onChange={(e) => setEditMyName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Branş
                </label>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.MEMBER_BRANCH_MAX}
                  value={editMyBranch}
                  onChange={(e) => setEditMyBranch(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Okul Adı
              </label>
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.MEMBER_SCHOOL_MAX}
                value={editMySchool}
                onChange={(e) => setEditMySchool(e.target.value)}
                placeholder="Okulunuzun adı"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
              >
                <UserCheck className="w-3.5 h-3.5" />
                {savingProfile ? 'Kaydediliyor...' : 'Profili Güncelle'}
              </button>
              {profileSaved && (
                <span className="text-xs text-emerald-700 font-medium">
                  Bilgileriniz güncellendi.
                </span>
              )}
            </div>
          </form>
        )}
      </div>

      {/* Deactivated Members (Admin Only) */}
      {isAdmin && members.some((m) => !m.active) && (
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="font-display text-sm font-semibold text-slate-900 mb-3">
            Pasif Üyeler
          </h3>
          <div className="divide-y divide-slate-200">
            {members
              .filter((m) => !m.active)
              .map((m) => (
                <div key={m.id} className="py-2.5 flex items-center justify-between text-xs">
                  <span className="text-slate-600">
                    {m.displayName} · {m.branch}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateMemberAdmin(m.id, { active: true })}
                    className="inline-flex items-center gap-1 text-blue-700 hover:underline"
                  >
                    <UserX className="w-3.5 h-3.5" />
                    Yeniden Aktifleştir
                  </button>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
