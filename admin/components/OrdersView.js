/**
 * SIDI-CAM Back-Office — Commandes & Suivi FlexPlan
 */
(function (global) {
  'use strict';

  const { useState } = global.React;
  const { html, DualPrice, ORDER_STATUSES, enrichFcfaText } = global.SIDICAM_ADMIN;

  function OrdersView({ orders, payments, notificationLogs, onUpdateStatus, onNotifyOrder, highlightedOrderId }) {
    const [statusFilter, setStatusFilter] = useState('all');
    const [notifyingId, setNotifyingId] = useState('');
    const safePayments = Array.isArray(payments) ? payments : [];
    const safeNotifs = Array.isArray(notificationLogs) ? notificationLogs : [];

    function findPaymentForOrder(orderId) {
      return safePayments.find((p) => Array.isArray(p.orderIds) && p.orderIds.includes(orderId));
    }

    function findNotificationsForOrder(orderId) {
      return safeNotifs.filter((n) => n.orderId === orderId);
    }

    async function handleClickNotify(orderId) {
      if (typeof onNotifyOrder !== 'function') return;
      setNotifyingId(orderId);
      try {
        await onNotifyOrder(orderId);
      } finally {
        setNotifyingId('');
      }
    }

    const filtered = orders.filter((o) => (statusFilter === 'all' ? true : o.status === statusFilter));
    const statuses = ['all', ...ORDER_STATUSES];

    return html`
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="font-display text-xs tracking-widest uppercase text-[#3d879b]">
              PRODUCTION & ADAPTATIONS À LA CARTE
            </div>
            <h1 className="font-display text-2xl sm:text-3xl text-[#042e38] uppercase mt-1">
              Commandes & Suivi FlexPlan
            </h1>
          </div>

          <div className="flex flex-wrap gap-2">
            ${statuses.map(
              (st) => html`
                <button
                  key=${st}
                  type="button"
                  onClick=${() => setStatusFilter(st)}
                  className=${`px-3 py-1.5 rounded text-xs font-semibold border transition ${
                    statusFilter === st
                      ? 'bg-[#042e38] text-white border-[#042e38]'
                      : 'bg-white text-[#333334] border-[#042e38]/20 hover:border-[#3d879b]'
                  }`}
                >
                  ${st === 'all' ? 'Toutes' : st}
                </button>
              `
            )}
          </div>
        </div>

        <div className="grid gap-4">
          ${filtered.map(
            (order) => html`
              <div
                key=${order.id}
                className=${`bg-white rounded-lg border p-5 shadow-sm transition ${
                  highlightedOrderId === order.id
                    ? 'border-[#3d879b] ring-2 ring-[#3d879b]/25'
                    : 'border-[#042e38]/12'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-base text-[#042e38]">${order.id}</span>
                      <span className="text-xs text-[#939598]">· ${order.date}</span>
                      <span className="px-2 py-0.5 rounded bg-[#f4f6f8] text-xs font-semibold text-[#6e695e]">
                        ${order.payment}
                      </span>
                      ${(() => {
                        const pay = findPaymentForOrder(order.id);
                        if (!pay) return null;
                        if (pay.status === 'paid' && pay.receiptNumber) {
                          return html`<a
                            href=${`payment.html?tx=${encodeURIComponent(pay.id)}`}
                            target="_blank"
                            className="px-2 py-0.5 rounded bg-[#3d879b]/15 border border-[#3d879b]/40 text-[#042e38] text-xs font-semibold hover:underline"
                          >
                            ✓ Reçu ${pay.receiptNumber}
                          </a>`;
                        }
                        return html`<a
                          href=${`payment.html?tx=${encodeURIComponent(pay.id)}`}
                          target="_blank"
                          className="px-2 py-0.5 rounded bg-[#6e695e]/15 border border-[#6e695e]/35 text-[#333334] text-xs font-semibold hover:underline"
                        >
                          Tx ${pay.id} (${pay.status})
                        </a>`;
                      })()}
                    </div>
                    <h3 className="font-semibold text-lg text-[#333334] mt-1">
                      ${order.client} — <span className="text-[#3d879b]">${order.city}</span>
                    </h3>
                    ${(order.phone || order.email) &&
                    html`<div className="text-xs text-[#6e695e] mt-0.5">
                      Contact : ${[order.phone, order.email].filter(Boolean).join(' · ')}
                    </div>`}
                    <div className="text-sm text-[#6e695e] mt-0.5">
                      Modèle : <strong className="text-[#042e38]">${order.planName}</strong> (${order.planId}) ·
                      Référent : ${order.engineer}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="font-display text-2xl text-[#042e38]">
                      <${DualPrice} amount=${order.amount} stacked=${true} />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
                      ${(() => {
                        const ordNotifs = findNotificationsForOrder(order.id);
                        const waEntry = ordNotifs.find((n) => n.waLink);
                        return html`
                          ${typeof onNotifyOrder === 'function' &&
                          html`
                            <button
                              type="button"
                              disabled=${notifyingId === order.id}
                              onClick=${() => handleClickNotify(order.id)}
                              className="px-2.5 py-1 rounded border border-[#042e38]/25 bg-white text-[11px] font-semibold text-[#042e38] hover:border-[#3d879b] transition disabled:opacity-60"
                            >
                              ${notifyingId === order.id
                                ? 'Envoi...'
                                : ordNotifs.length > 0
                                ? `✉ Renotifier (${ordNotifs.length})`
                                : '✉ Notifier client'}
                            </button>
                          `}
                          ${waEntry &&
                          html`
                            <a
                              href=${waEntry.waLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1 rounded bg-[#042e38] text-white text-[11px] font-semibold hover:bg-[#3d879b] transition"
                            >
                              WhatsApp ↗
                            </a>
                          `}
                        `;
                      })()}
                      <a
                        href=${`verify.html?order=${encodeURIComponent(order.id)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded border border-[#3d879b]/40 bg-[#3d879b]/10 text-[11px] font-semibold text-[#042e38] hover:bg-[#3d879b] hover:text-white transition"
                      >
                        Certificat QR Mairie ↗
                      </a>
                      <label className="text-xs text-[#6e695e]">Statut :</label>
                      <select
                        value=${order.status}
                        onChange=${(e) => onUpdateStatus(order.id, e.target.value)}
                        className="px-2.5 py-1 rounded border border-[#042e38]/25 bg-white text-xs font-semibold text-[#042e38]"
                      >
                        ${ORDER_STATUSES.map(
                          (st) => html`<option key=${st} value=${st}>${st}</option>`
                        )}
                      </select>
                    </div>
                  </div>
                </div>

                ${order.flexOptions.length > 0 &&
                html`
                  <div className="mt-4 pt-3 border-t border-[#042e38]/10 flex flex-wrap gap-2">
                    ${order.flexOptions.map(
                      (opt) => html`
                        <span
                          key=${opt}
                          className="px-2.5 py-1 rounded bg-[#3d879b]/12 text-[#042e38] text-xs font-semibold"
                        >
                          + ${enrichFcfaText(opt)}
                        </span>
                      `
                    )}
                  </div>
                `}

                ${order.note &&
                html`
                  <div className="mt-3 text-xs text-[#6e695e] bg-[#f4f6f8] px-3 py-2 rounded border-l-2 border-[#3d879b]">
                    Note client / terrain : "${order.note}"
                  </div>
                `}
              </div>
            `
          )}
        </div>
      </div>
    `;
  }

  global.SIDICAM_ADMIN.OrdersView = OrdersView;
})(window);
