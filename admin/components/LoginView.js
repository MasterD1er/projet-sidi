/**
 * SIDI-CAM Back-Office — Écran de connexion sécurisé (Admin, Validateurs ONIGC / ONAC & Agent Mairie)
 * Master Design SARL — Yaoundé, Cameroun
 */
(function (global) {
  'use strict';

  const { useState } = global.React;
  const { html } = global.SIDICAM_ADMIN;

  function LoginView({ onLoginSuccess, allowDemoLogin }) {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    async function handleSubmit(e) {
      e.preventDefault();
      setError('');
      setSubmitting(true);
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: email.trim(), password }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.user) {
          throw new Error(data.error || 'Identifiants invalides.');
        }
        onLoginSuccess(data.user);
      } catch (err) {
        setError(err.message || 'Connexion impossible.');
      } finally {
        setSubmitting(false);
      }
    }

    function fillAccount(demoEmail, demoPass) {
      setEmail(demoEmail);
      setPassword(demoPass);
      setError('');
    }

    return html`
      <div className="min-h-screen bg-[#042e38] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-xl shadow-2xl overflow-hidden border border-white/15">
          <!-- Brand Header strictly on #042e38 -->
          <div className="bg-[#042e38] text-white px-7 py-6 text-center border-b-4 border-[#3d879b]">
            <div className="w-16 h-16 mx-auto rounded-full overflow-hidden border-2 border-[#3d879b] shadow-lg bg-[#042e38]">
              <img
                src="public/logo-master-design-3d.jpg"
                alt="Master Design — Design your future"
                className="w-full h-full object-cover scale-[1.13]"
              />
            </div>
            <h1 className="font-display text-2xl tracking-wider uppercase mt-3">
              SIDI-CAM <span className="text-[#3d879b]">BACK-OFFICE</span>
            </h1>
            <p className="text-xs text-white/75 mt-1">
              Master Design SARL · Design your future — Accès sécurisé
            </p>
          </div>

          <form onSubmit=${handleSubmit} className="p-7 space-y-4">
            ${error &&
            html`<div className="p-3 rounded bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
              ${error}
            </div>`}

            <div>
              <label className="block text-xs font-bold uppercase tracking-wide text-[#042e38] mb-1.5">
                Email professionnel
              </label>
              <input
                type="email"
                required
                value=${email}
                onInput=${(e) => setEmail(e.target.value)}
                placeholder="ex: admin@masterdesign.cm"
                className="w-full px-3.5 py-2.5 rounded border border-[#042e38]/25 text-sm focus:outline-none focus:border-[#3d879b]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wide text-[#042e38] mb-1.5">
                Mot de passe
              </label>
              <div className="flex gap-2">
                <input
                  type=${showPassword ? 'text' : 'password'}
                  required
                  value=${password}
                  onInput=${(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="flex-1 px-3.5 py-2.5 rounded border border-[#042e38]/25 text-sm focus:outline-none focus:border-[#3d879b]"
                />
                <button
                  type="button"
                  onClick=${() => setShowPassword((v) => !v)}
                  aria-pressed=${showPassword}
                  aria-label=${showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  className="px-3.5 py-2.5 rounded border border-[#042e38]/25 bg-[#f4f6f8] text-xs font-semibold text-[#042e38] hover:border-[#3d879b] transition shrink-0"
                >
                  ${showPassword ? 'Masquer' : 'Afficher'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled=${submitting}
              className="w-full py-2.5 px-4 rounded bg-[#3d879b] text-white font-semibold text-sm hover:bg-[#327283] transition disabled:opacity-60"
            >
              ${submitting ? 'Vérification en cours...' : 'Se connecter au Back-Office'}
            </button>

            <!-- Local Dev Quick-Fill Roles Helper (masqué automatiquement en NODE_ENV=production) -->
            ${allowDemoLogin &&
            html`
              <div className="pt-4 border-t border-[#042e38]/12 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#6e695e]">
                  Comptes de test locaux (cliquez pour pré-remplir)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick=${() => fillAccount('admin@masterdesign.cm', 'MasterDesign2026!')}
                    className="text-left p-2.5 rounded border border-[#042e38]/20 bg-[#f4f6f8] hover:border-[#3d879b] transition"
                  >
                    <div className="text-xs font-bold text-[#042e38]">Admin Master Design</div>
                    <div className="text-[10px] text-[#6e695e]">Accès complet (6 vues)</div>
                  </button>
                  <button
                    type="button"
                    onClick=${() => fillAccount('etoundi@masterdesign.cm', 'Onigc2026!')}
                    className="text-left p-2.5 rounded border border-[#042e38]/20 bg-[#f4f6f8] hover:border-[#3d879b] transition"
                  >
                    <div className="text-xs font-bold text-[#042e38]">Ingénieur ONIGC</div>
                    <div className="text-[10px] text-[#6e695e]">Plans, FlexPlan & QR</div>
                  </button>
                  <button
                    type="button"
                    onClick=${() => fillAccount('urbanisme@yde5.cm', 'Yde5Mairie2026!')}
                    className="sm:col-span-2 text-left p-2.5 rounded border border-[#3d879b]/45 bg-[#3d879b]/10 hover:border-[#042e38] transition flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-bold text-[#042e38]">Agent Mairie — Yaoundé 5e (Pilote)</div>
                      <div className="text-[10px] text-[#6e695e]">Accès dédié Vérificateur Mairie · Journal d’audit & Export CSV</div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-[#042e38] text-white text-[10px] font-bold uppercase shrink-0">
                      Mairie
                    </span>
                  </button>
                </div>
              </div>
            `}

            <div className="text-center pt-2">
              <a href="index.html" className="text-xs font-semibold text-[#3d879b] hover:underline">
                ← Retour au catalogue public SIDI-CAM
              </a>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  global.SIDICAM_ADMIN.LoginView = LoginView;
})(window);
