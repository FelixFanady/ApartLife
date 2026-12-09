import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Icon } from "@/components/Icon";
import { useFeedback } from "@/components/Feedback";
import { roleLabel, useAuth, type Role } from "@/auth/AuthContext";

const roles: Role[] = ["admin", "resident", "technician"];

const demoAccount: Record<Role, { email: string; password: string }> = {
  admin: { email: "admin@hunianhub.id", password: "Admin123!" },
  resident: { email: "budi.santoso@hunianhub.id", password: "Resident123!" },
  technician: { email: "andi.pratama@hunianhub.id", password: "Tech123!" },
};

function Towers() {
  const towers = [
    { x: 40, w: 120, h: 520 },
    { x: 180, w: 150, h: 640 },
    { x: 350, w: 110, h: 460 },
    { x: 480, w: 160, h: 700 },
  ];
  return (
    <svg
      className="towers"
      viewBox="0 0 680 800"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0e3b32" stopOpacity="0.2" />
          <stop offset="1" stopColor="#0a2c25" stopOpacity="1" />
        </linearGradient>
      </defs>
      {towers.map((t, i) => (
        <g key={i}>
          <rect
            x={t.x}
            y={800 - t.h}
            width={t.w}
            height={t.h}
            fill="#1f5e50"
            rx="4"
          />
          {Array.from({ length: Math.floor(t.h / 34) }, (_, r) =>
            Array.from({ length: Math.floor(t.w / 30) }, (_, c) => (
              <rect
                key={`${r}-${c}`}
                x={t.x + 10 + c * 30}
                y={800 - t.h + 14 + r * 34}
                width="18"
                height="20"
                rx="2"
                fill={(r * 7 + c * 3 + i) % 5 === 0 ? "#c4ddd3" : "#2d7564"}
                opacity={(r * 7 + c * 3 + i) % 5 === 0 ? 0.7 : 0.6}
              />
            )),
          )}
        </g>
      ))}
      <rect width="680" height="800" fill="url(#fade)" />
    </svg>
  );
}

export default function Login() {
  const { loginWithApi } = useAuth();
  const { busy, toast, runWithLock } = useFeedback();
  const navigate = useNavigate();
  const [role, setRole] = useState<Role>("resident");
  const [email, setEmail] = useState(demoAccount.resident.email);
  const [password, setPassword] = useState(demoAccount.resident.password);
  const [show, setShow] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    await runWithLock(async () => {
      try {
        await loginWithApi(email, password);
        toast("Berhasil masuk ke portal.", "success");
        navigate("/app");
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "Login gagal. Periksa email/password atau koneksi backend.";
        toast(msg, "error");
      }
    }, "Memverifikasi akun...");
  };

  return (
    <div className="login">
      <section className="login-visual">
        <Towers />
        <div className="login-brand">
          <span className="brand-mark">
            <Icon name="building" size={18} />
          </span>
          <div>
            <div style={{ fontWeight: 800, lineHeight: 1.1 }}>ApartLife</div>
            <div className="text-xs" style={{ opacity: 0.75 }}>
              Property & Resident Portal
            </div>
          </div>
        </div>

        <div style={{ display: "grid", gap: 12 }}>
          <h1 className="login-headline">
            Hidup nyaman dan terhubung di setiap tower.
          </h1>
          <p className="text-sm" style={{ opacity: 0.8, maxWidth: 440 }}>
            Satu portal untuk pengelola properti, teknisi, dan penghuni.
          </p>
        </div>

        <div className="login-facts">
          <span>Tower B1, B2 & B3</span>
          <span>·</span>
          <span>500 Unit Hunian</span>
          <span>·</span>
          <span>Akses RFID & Layanan Terpadu</span>
        </div>
      </section>

      <section className="login-panel">
        <form className="login-card" onSubmit={submit}>
          <div>
            <h2 style={{ fontSize: 22, fontWeight: 800 }}>
              Masuk ke akun Anda
            </h2>
            <p className="text-sm text-muted">
              Masukkan email dan password yang terdaftar.
            </p>
          </div>

          <label className="field">
            <span className="field-label">Alamat email</span>
            <span className="input">
              <Icon name="mail" size={18} />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </span>
          </label>

          <div className="field">
            <span className="field-label">
              <label htmlFor="pw">Password</label>
            </span>
            <span className="input">
              <Icon name="lock" size={18} />
              <input
                id="pw"
                type={show ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setShow(!show)}
                aria-label={
                  show ? "Sembunyikan password" : "Tampilkan password"
                }
              >
                <Icon name={show ? "eyeOff" : "eye"} size={18} />
              </button>
            </span>
          </div>

          <div className="field">
            <span className="field-label">Akun demo</span>
            <div className="segmented" role="group" aria-label="Pilih role">
              {roles.map((r) => (
                <button
                  type="button"
                  key={r}
                  aria-pressed={role === r}
                  onClick={() => {
                    setRole(r);
                    setEmail(demoAccount[r].email);
                    setPassword(demoAccount[r].password);
                  }}
                >
                  {roleLabel[r]}
                </button>
              ))}
            </div>
          </div>

          <button
            className="btn btn-primary btn-block"
            style={{ height: 48 }}
            disabled={busy}
          >
            {busy ? "Memproses..." : "Masuk ke Portal"}
          </button>

          <div className="login-foot">
            <span>Butuh akses? Hubungi Building Management</span>
            <Link
              to="/install"
              className="link"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                marginTop: 6,
                fontWeight: 700,
                color: "var(--green-900)",
              }}
            >
              <Icon name="smartphone" size={14} />
              Pasang aplikasi di HP / Desktop
            </Link>
          </div>
        </form>
      </section>
    </div>
  );
}
