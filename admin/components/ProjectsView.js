/**
 * SIDI-CAM Back-Office — Vue 2 : Catalogue des Projets (Liste filtrable + Éditeur 6 onglets + Aperçu public)
 */
(function (global) {
  'use strict';

  const { useState } = global.React;
  const { html, formatFCFA } = global.SIDICAM_ADMIN;

  function createBlankProject(count) {
    const num = String(120 + count).padStart(3, '0');
    return {
      id: `MD-NEW-${num}`,
      name: 'Nouvelle Villa Bioclimatique',
      typology: 'Plain-pied',
      style: 'Bioclimatique contemporain',
      status: 'brouillon',
      badges: ['BTC locale'],
      surfaceHabitable: 110,
      surfaceAnnexe: 20,
      length: 13,
      width: 9,
      plotMinLength: 17,
      plotMinWidth: 13,
      bedrooms: 3,
      suites: 1,
      bathrooms: 2,
      parking: 1,
      roofType: 'Toiture 2 pentes ventilée',
      constructiveSystem: 'BTC',
      bioclimaticOptions: ['ventilation', 'debords'],
      foundationType: 'Semelles filantes & soubassement pierre',
      mainImage: 'assets/plans/plan-mfoundi-btc.jpg',
      gallery3d: [],
      blueprintFiles: [],
      deliverables: { pdf: '', dwg: '', rsa: '', dqe: '' },
      onigcValidated: false,
      engineerId: 'eng-1',
      norms: ['Normes CEMAC'],
      qrCodeId: `SIDI-QR-2026-0${num}`,
      priceFullPack: 95000,
      priceCalcOnly: 35000,
      dqeQuantities: { cementBags: 190, steelKg: 1300, blocksCount: 3900, timberM3: 4.0 },
      flexOptions: {
        redistribution: { active: true, price: 15000, label: 'Redistribution intérieure' },
        fondation: { active: true, price: 20000, label: 'Adaptation au sol / fondation' },
        facade: { active: true, price: 15000, label: 'Modification de façade' },
        vues3d: { active: true, price: 10000, label: 'Vues 3D supplémentaires' },
      },
    };
  }

  function ProjectsView({ projects, editingProject, onStartEdit, onCancelEdit, onSaveProject }) {
    const [search, setSearch] = useState('');
    const [typFilter, setTypFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');
    const [previewProject, setPreviewProject] = useState(null);

    const ProjectFormEditor = global.SIDICAM_ADMIN.ProjectFormEditor;

    const filtered = projects.filter((p) => {
      if (typFilter !== 'all' && p.typology !== typFilter) return false;
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!`${p.id} ${p.name} ${p.constructiveSystem}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });

    return html`
      <div className="space-y-5">
        ${!editingProject
          ? html`
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="font-display text-xs tracking-widest uppercase text-[#3d879b]">
                    BASE TECHNIQUE DES PLANS
                  </div>
                  <h1 className="font-display text-2xl sm:text-3xl text-[#042e38] uppercase mt-1">
                    Catalogue des Projets
                  </h1>
                </div>

                <button
                  type="button"
                  onClick=${() => onStartEdit(createBlankProject(projects.length))}
                  className="px-4 py-2.5 rounded bg-[#3d879b] text-white text-sm font-semibold hover:bg-[#327283]"
                >
                  + Nouveau Projet
                </button>
              </div>

              <!-- Filter Bar -->
              <div className="bg-white rounded-lg border border-[#042e38]/12 p-4 flex flex-wrap gap-3 items-center">
                <input
                  type="text"
                  value=${search}
                  onInput=${(e) => setSearch(e.target.value)}
                  placeholder="Rechercher référence, nom ou matériau..."
                  className="flex-1 min-w-[220px] px-3 py-2 rounded border border-[#042e38]/20 text-sm"
                />
                <select
                  value=${typFilter}
                  onChange=${(e) => setTypFilter(e.target.value)}
                  className="px-3 py-2 rounded border border-[#042e38]/20 text-sm bg-white"
                >
                  <option value="all">Toutes typologies</option>
                  <option value="Plain-pied">Plain-pied</option>
                  <option value="Duplex">Duplex</option>
                  <option value="R+1 à R+3">R+1 à R+3</option>
                  <option value="Économique">Économique</option>
                </select>
                <select
                  value=${statusFilter}
                  onChange=${(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2 rounded border border-[#042e38]/20 text-sm bg-white"
                >
                  <option value="all">Tous statuts</option>
                  <option value="publie">Publié</option>
                  <option value="brouillon">Brouillon</option>
                </select>
              </div>

              <!-- Projects Table -->
              <div className="bg-white rounded-lg border border-[#042e38]/12 shadow-sm overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#f4f6f8] text-[#6e695e] text-xs uppercase border-b border-[#042e38]/10">
                      <th className="py-3 px-4">Aperçu</th>
                      <th className="py-3 px-4">Référence &amp; Nom</th>
                      <th className="py-3 px-4">Typologie</th>
                      <th className="py-3 px-4">Surface</th>
                      <th className="py-3 px-4">Prix Pack</th>
                      <th className="py-3 px-4">Validation ONIGC</th>
                      <th className="py-3 px-4">Statut</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#042e38]/10">
                    ${filtered.map(
                      (p) => html`
                        <tr key=${p.id} className="hover:bg-[#f4f6f8]/60">
                          <td className="py-3 px-4">
                            <img
                              src=${p.mainImage}
                              alt=${p.name}
                              style=${{ objectPosition: p.mainImagePosition || '50% 50%' }}
                              className="w-20 h-12 object-cover rounded border border-[#042e38]/15"
                            />
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-display text-xs text-[#3d879b]">${p.id}</div>
                            <div className="font-bold text-[#042e38]">${p.name}</div>
                            <div className="text-xs text-[#6e695e]">${p.constructiveSystem}</div>
                          </td>
                          <td className="py-3 px-4 text-[#333334]">${p.typology}</td>
                          <td className="py-3 px-4 font-semibold text-[#042e38]">${p.surfaceHabitable} m²</td>
                          <td className="py-3 px-4 font-display text-[#042e38] whitespace-nowrap">
                            ${formatFCFA(p.priceFullPack)}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className=${`px-2.5 py-1 rounded text-xs font-semibold ${
                                p.onigcValidated
                                  ? 'bg-[#3d879b]/15 text-[#042e38]'
                                  : 'bg-[#6e695e]/15 text-[#6e695e]'
                              }`}
                            >
                              ${p.onigcValidated ? '✓ Validé ONIGC' : 'En attente'}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className=${`px-2.5 py-1 rounded text-xs font-semibold ${
                                p.status === 'publie'
                                  ? 'bg-[#042e38] text-white'
                                  : 'bg-[#939598]/25 text-[#333334]'
                              }`}
                            >
                              ${p.status === 'publie' ? 'Publié' : 'Brouillon'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                            <button
                              type="button"
                              onClick=${() => setPreviewProject(p)}
                              className="px-2.5 py-1 rounded border border-[#042e38]/20 text-xs font-semibold text-[#6e695e] hover:text-[#042e38]"
                            >
                              Aperçu
                            </button>
                            <button
                              type="button"
                              onClick=${() => onStartEdit(p)}
                              className="px-3 py-1 rounded bg-[#042e38] text-white text-xs font-semibold hover:bg-[#3d879b]"
                            >
                              Éditer
                            </button>
                          </td>
                        </tr>
                      `
                    )}
                  </tbody>
                </table>
              </div>
            `
          : html`
              <${ProjectFormEditor}
                initialProject=${editingProject}
                onSave=${onSaveProject}
                onCancel=${onCancelEdit}
                onPreview=${(proj) => setPreviewProject(proj)}
              />
            `}

        <!-- Public Card Preview Modal -->
        ${previewProject &&
        html`
          <div className="fixed inset-0 z-50 bg-[#042e38]/70 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl max-w-md w-full overflow-hidden shadow-2xl border border-[#042e38]/20">
              <div className="px-5 py-3.5 bg-[#042e38] text-white flex items-center justify-between">
                <span className="font-display text-sm uppercase tracking-wider">
                  Aperçu fiche publique catalogue
                </span>
                <button
                  type="button"
                  onClick=${() => setPreviewProject(null)}
                  className="text-white/80 hover:text-white text-xl leading-none"
                >
                  ×
                </button>
              </div>
              <div className="relative aspect-video bg-[#042e38]">
                <img
                  src=${previewProject.mainImage}
                  alt=${previewProject.name}
                  style=${{ objectPosition: previewProject.mainImagePosition || '50% 50%' }}
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-3 left-3 px-2 py-1 rounded bg-[#042e38]/90 text-white font-display text-[11px] uppercase">
                  ${previewProject.onigcValidated && previewProject.onacValidated
                    ? 'Validé ONIGC & ONAC'
                    : previewProject.onigcValidated
                    ? 'Validé ONIGC / CEMAC'
                    : previewProject.onacValidated
                    ? 'Validé ONAC'
                    : 'En relecture ONIGC / ONAC'}
                </span>
                <span className="absolute top-3 right-3 px-2 py-1 rounded bg-white/95 text-[#042e38] font-display text-[11px] uppercase">
                  ${previewProject.constructiveSystem}
                </span>
              </div>
              <div className="p-5">
                <div className="text-xs font-bold uppercase text-[#3d879b]">${previewProject.typology}</div>
                <h3 className="font-display text-xl text-[#042e38] mt-0.5">${previewProject.name}</h3>
                <div className="grid grid-cols-3 gap-2 bg-[#f4f6f8] p-2.5 rounded my-3 text-center">
                  <div>
                    <div className="text-[10px] uppercase text-[#6e695e]">Surface</div>
                    <div className="font-bold text-xs text-[#042e38]">${previewProject.surfaceHabitable} m²</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-[#6e695e]">Emprise</div>
                    <div className="font-bold text-xs text-[#042e38]">${previewProject.length}×${previewProject.width} m</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-[#6e695e]">Chambres</div>
                    <div className="font-bold text-xs text-[#042e38]">${previewProject.bedrooms}</div>
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-[#042e38]/10 pt-3">
                  <span className="text-xs text-[#6e695e]">Plans + Structure + DQE</span>
                  <strong className="font-display text-xl text-[#042e38]">
                    ${formatFCFA(previewProject.priceFullPack)}
                  </strong>
                </div>
              </div>
            </div>
          </div>
        `}
      </div>
    `;
  }

  global.SIDICAM_ADMIN.ProjectsView = ProjectsView;
})(window);
