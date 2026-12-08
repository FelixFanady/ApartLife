import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '@/components/Icon'
import { Badge } from '@/components/ui'
import { roleLabel, useAuth } from '@/auth/AuthContext'
import { TextField } from '@/components/PageKit'
import { useFeedback } from '@/components/Feedback'
import { changePasswordApi, updateMeApi } from '@/lib/api'
import { useApiMe } from '@/lib/hooks'
import { triggerInstall, usePwa } from '@/pwa'

export default function Profile() {
  const { session, updateSession, logout } = useAuth()
  const { busy, toast, runWithLock } = useFeedback()
  const { data: me, reload: reloadMe } = useApiMe()
  const pwa = usePwa()

  const [editing, setEditing] = useState(false)
  const [changingPw, setChangingPw] = useState(false)
  const [showPwaInfo, setShowPwaInfo] = useState(false)
  const [name, setName] = useState(session?.name ?? '')
  const [phone, setPhone] = useState(session?.phoneNumber ?? '')
  const [oldPw, setOldPw] = useState('')
  const [newPw, setNewPw] = useState('')

  useEffect(() => {
    if (me?.profile) {
      setName(me.profile.full_name)
      setPhone(me.profile.phone_number)
    }
  }, [me])

  if (!session) return null

  const displayName = me?.profile?.full_name ?? session.name
  const displayPhone = me?.profile?.phone_number ?? session.phoneNumber ?? '-'
  const unit = me?.unit
  const cards = me?.access_cards ?? []

  const initials = displayName
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')

  const saveProfile = async () => {
    if (name.trim().length < 3) return
    await runWithLock(async () => {
      try {
        const updated = await updateMeApi({
          full_name: name.trim(),
          phone_number: phone.trim() || undefined,
        })
        updateSession({ name: updated.full_name, phoneNumber: updated.phone_number })
        reloadMe()
        setEditing(false)
        toast('Profil berhasil diperbarui.', 'success')
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal memperbarui profil.', 'error')
      }
    }, 'Menyimpan profil...')
  }

  const savePw = async () => {
    if (oldPw.length < 4 || newPw.length < 8) return
    await runWithLock(async () => {
      try {
        await changePasswordApi({ current_password: oldPw, new_password: newPw })
        setOldPw('')
        setNewPw('')
        setChangingPw(false)
        toast('Password berhasil diperbarui.', 'success')
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Gagal mengganti password.', 'error')
      }
    }, 'Memperbarui password...')
  }

  const installApp = async () => {
    if (pwa.canInstall) {
      const outcome = await triggerInstall()
      if (outcome === 'accepted') toast('HunianHub terpasang di layar utama.', 'success')
      return
    }
    setShowPwaInfo((v) => !v)
  }

  return (
    <div className="profile">
      <h1 className="h-page profile-head">Profil</h1>

      <div className="profile-side stack">
        <section className="card row-flex" style={{ gap: 16 }}>
          <span className="avatar" style={{ width: 64, height: 64, fontSize: 22 }}>
            {initials}
          </span>
          <div style={{ minWidth: 0 }}>
            <div className="h-card" style={{ fontSize: 18 }}>
              {displayName}
            </div>
            <div className="text-sm text-muted">{session.email}</div>
            <div className="row-flex" style={{ gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
              <span className="badge badge-pill info">{roleLabel[session.role]}</span>
              {session.role === 'resident' && unit && (
                <span className="badge badge-pill success">Unit {unit.unit_number}</span>
              )}
            </div>
          </div>
        </section>

        {session.role === 'resident' && (
          <section className="card">
            <dl className="kv">
              <div>
                <dt>Unit</dt>
                <dd>{unit?.unit_number ?? '-'}</dd>
              </div>
              <div>
                <dt>Tower</dt>
                <dd>{unit ? `Tower ${unit.tower_block}` : '-'}</dd>
              </div>
              <div>
                <dt>Lantai</dt>
                <dd>{unit?.floor ?? '-'}</dd>
              </div>
              <div>
                <dt>Jenis penghuni</dt>
                <dd>{me?.profile?.resident_type ?? '-'}</dd>
              </div>
              <div>
                <dt>Telepon</dt>
                <dd>{displayPhone}</dd>
              </div>
              <div>
                <dt>Kartu akses RFID</dt>
                <dd>{cards.length} kartu aktif</dd>
              </div>
            </dl>
          </section>
        )}

        <button className="btn btn-ghost btn-block d-only" style={{ color: 'var(--danger)' }} onClick={logout} disabled={busy}>
          <Icon name="logout" size={18} /> Keluar
        </button>
      </div>

      <div className="profile-menu stack">
        <section className="card" style={{ padding: 6 }}>
          <button
            className="row"
            style={{ width: '100%', boxShadow: 'none', textAlign: 'left' }}
            onClick={() => {
              setEditing(!editing)
              setChangingPw(false)
            }}
          >
            <span className="row-icon" style={{ width: 40, height: 40 }}>
              <Icon name="user" size={18} />
            </span>
            <span className="row-main row-title">Edit profil</span>
            <Icon name={editing ? 'chevronDown' : 'chevronRight'} size={18} style={{ color: 'var(--muted)' }} />
          </button>

          {session.role === 'resident' && (
            <>
              <div className="divider" style={{ margin: '0 14px' }} />
              <Link to="/app/kartu" className="row" style={{ width: '100%', boxShadow: 'none', textAlign: 'left' }}>
                <span className="row-icon" style={{ width: 40, height: 40 }}>
                  <Icon name="card" size={18} />
                </span>
                <span className="row-main row-title">Kartu akses RFID saya</span>
                <Icon name="chevronRight" size={18} style={{ color: 'var(--muted)' }} />
              </Link>
            </>
          )}

          <div className="divider" style={{ margin: '0 14px' }} />
          <button
            className="row"
            style={{ width: '100%', boxShadow: 'none', textAlign: 'left' }}
            onClick={() => {
              setChangingPw(!changingPw)
              setEditing(false)
            }}
          >
            <span className="row-icon" style={{ width: 40, height: 40 }}>
              <Icon name="lock" size={18} />
            </span>
            <span className="row-main row-title">Ganti password</span>
            <Icon name={changingPw ? 'chevronDown' : 'chevronRight'} size={18} style={{ color: 'var(--muted)' }} />
          </button>

          <div className="divider" style={{ margin: '0 14px' }} />
          <button className="row" style={{ width: '100%', boxShadow: 'none', textAlign: 'left' }} onClick={installApp}>
            <span className="row-icon" style={{ width: 40, height: 40 }}>
              <Icon name="smartphone" size={18} />
            </span>
            <div className="row-main">
              <div className="row-title">Aplikasi Mobile (PWA)</div>
              <div className="row-sub">
                {pwa.isStandalone ? 'Terpasang di layar utama' : pwa.canInstall ? 'Siap dipasang di perangkat ini' : 'Panduan pasang Android & iOS'}
              </div>
            </div>
            <Badge tone={pwa.isOnline ? 'success' : 'warning'}>{pwa.isOnline ? 'Online' : 'Offline'}</Badge>
          </button>
        </section>

        {showPwaInfo && (
          <section className="card stack">
            <div className="between">
              <div className="h-card">Pasang HunianHub di HP</div>
              <Badge tone={pwa.isStandalone ? 'success' : 'info'}>{pwa.isStandalone ? 'Terpasang' : pwa.isIos ? 'iOS Safari' : 'Android / Web'}</Badge>
            </div>
            {pwa.isStandalone ? (
              <p className="text-sm text-muted">Aplikasi sudah berjalan dalam mode layar penuh (Standalone PWA) dan mendukung cache offline.</p>
            ) : (
              <ol className="pwa-steps">
                <li>
                  <b>iPhone / iPad (Safari):</b> Ketuk ikon Bagikan
                  <span className="pwa-inline-badge" aria-hidden="true">
                    <Icon name="share" size={13} />
                  </span>
                  lalu pilih <b>Tambah ke Layar Utama</b>.
                </li>
                <li>
                  <b>Android (Chrome):</b> Ketuk menu titik tiga (⋮) di kanan atas lalu pilih <b>Tambahkan ke layar utama</b> atau <b>Pasang aplikasi</b>.
                </li>
              </ol>
            )}
          </section>
        )}

        {editing && (
          <section className="card stack">
            <div className="h-card">Edit profil</div>
            <TextField label="Nama lengkap" icon="user" value={name} onChange={setName} maxLength={120} />
            <TextField label="Nomor telepon" icon="phone" type="tel" value={phone} onChange={setPhone} maxLength={30} />
            <div className="row-flex" style={{ justifyContent: 'flex-end' }}>
              <button className="btn btn-ghost btn-sm" onClick={() => setEditing(false)} disabled={busy}>
                Batal
              </button>
              <button className="btn btn-primary btn-sm" disabled={busy || name.trim().length < 3} onClick={() => void saveProfile()}>
                Simpan
              </button>
            </div>
          </section>
        )}

        {changingPw && (
          <section className="card stack">
            <div className="h-card">Ganti password</div>
            <TextField label="Password saat ini" icon="lock" type="password" value={oldPw} onChange={setOldPw} />
            <TextField label="Password baru" icon="lock" type="password" value={newPw} onChange={setNewPw} hint="Minimal 8 karakter." />
            <div className="row-flex" style={{ justifyContent: 'flex-end' }}>
              <button className="btn btn-ghost btn-sm" onClick={() => setChangingPw(false)} disabled={busy}>
                Batal
              </button>
              <button className="btn btn-primary btn-sm" disabled={busy || oldPw.length < 4 || newPw.length < 8} onClick={() => void savePw()}>
                Simpan password
              </button>
            </div>
          </section>
        )}
      </div>

      <button className="btn btn-ghost btn-block m-only" style={{ color: 'var(--danger)' }} onClick={logout} disabled={busy}>
        <Icon name="logout" size={18} /> Keluar
      </button>
    </div>
  )
}
