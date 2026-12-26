import { DEFAULT_CENTER, DEFAULT_ZOOM } from './config.js';
import {
  getSession,
  signIn,
  signUpPharmacy,
  signOut,
  isMasterUser,
  getBanners,
  createBanner,
  toggleBanner,
  deleteBanner,
  getPublicPharmacies,
  getAllPharmacies,
  getMyPharmacy,
  getPharmacyById,
  updatePharmacy,
  deletePharmacy,
  uploadPromotionImage,
  uploadBannerImage,
  getPromotionsByPharmacy,
  createPromotion,
  deletePromotion,
} from './api.js';
import { getRoute, navigate } from './router.js';

// Cambia este número por el WhatsApp de ventas de Red Farma (ej: 584121234567)
const SALES_WHATSAPP = '584121428549';

const PLANS = [
  {
    code: 'trial',
    name: 'Prueba Inicial',
    price: 'Gratis',
    period: '/ 15 días',
    badge: 'Ideal para probar',
    featured: false,
    features: [
      'Aparición en el mapa público',
      'Ficha básica de farmacia',
      'Botón de cotización por WhatsApp',
      'Activación sujeta a verificación',
    ],
  },
  {
    code: 'basic',
    name: 'Plan Básico',
    price: '$15',
    period: '/ mes',
    badge: 'Más elegido',
    featured: true,
    features: [
      'Todo lo incluido en Prueba Inicial',
      'Hasta 5 promociones con foto',
      'Portal propio para gestionar ofertas',
      'Soporte por WhatsApp',
    ],
  },
  {
    code: 'pro',
    name: 'Plan Destacado',
    price: '$30',
    period: '/ mes',
    badge: 'Máxima visibilidad',
    featured: false,
    features: [
      'Promociones con foto ilimitadas',
      'Banner global destacado arriba del mapa',
      'Prioridad en el directorio local',
      'Acompañamiento de publicación',
    ],
  },
];

const navEl = document.getElementById('nav');
const appEl = document.getElementById('app');

let currentSession = null;
let currentIsMaster = false;
let currentMap = null;

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildWhatsAppUrl(phone, text) {
  const clean = String(phone || '').replace(/\D/g, '');
  return `https://wa.me/${clean}?text=${encodeURIComponent(text)}`;
}

function validarImagenPromo(file) {
  if (!file) return;
  const permitidos = [
    'image/jpeg',
    'image/jpg',
    'image/pjpeg',
    'image/png',
    'image/webp',
  ];
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const extOk = ['jpg', 'jpeg', 'jfif', 'png', 'webp'].includes(ext);

  if (!permitidos.includes((file.type || '').toLowerCase()) && !extOk) {
    throw new Error('Solo se permiten imágenes JPG, JFIF, PNG o WEBP.');
  }
  if (file.size > 3 * 1024 * 1024) {
    throw new Error('La imagen debe pesar máximo 3 MB.');
  }
}

function destroyMap() {
  if (currentMap) {
    currentMap.remove();
    currentMap = null;
  }
}

async function refreshAuth() {
  currentSession = await getSession();
  currentIsMaster = currentSession
    ? await isMasterUser(currentSession.user.id)
    : false;
  renderNav();
}

function renderNav() {
  const buttons = [
    `<button class="btn-nav" data-go="directory">Directorio</button>`,
    `<button class="btn-nav" data-go="plans">Planes</button>`,
    `<button class="btn-white" data-go="register">Registrar mi farmacia</button>`,
  ];

  if (currentSession) {
    if (currentIsMaster) {
      buttons.push(`<button class="btn-accent" data-go="master">Panel Maestro</button>`);
    } else {
      buttons.push(`<button class="btn-accent" data-go="portal">Mi farmacia</button>`);
    }
    buttons.push(`<button class="btn-danger" id="btnLogout">Salir</button>`);
  } else {
    buttons.push(`<button class="btn-nav" data-go="login">Ingresar</button>`);
  }

  navEl.innerHTML = buttons.join('');

  navEl.querySelectorAll('[data-go]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.go));
  });

  const btnLogout = document.getElementById('btnLogout');
  if (btnLogout) {
    btnLogout.addEventListener('click', async () => {
      await signOut();
      await refreshAuth();
      navigate('directory');
    });
  }
}

/* ---------- VISTA: PLANES Y SUSCRIPCIÓN ---------- */
function renderPlans() {
  destroyMap();

  const cardsHtml = PLANS.map((plan) => {
    const waMsg = `Hola Red Farma, quiero información para activar el *${plan.name}* (${plan.price} ${plan.period}) para mi farmacia.`;
    return `
      <div class="plan-card ${plan.featured ? 'featured' : ''}">
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <strong>${esc(plan.name)}</strong>
            <span class="badge badge-active">${esc(plan.badge)}</span>
          </div>
          <div class="plan-price">${esc(plan.price)} <span>${esc(plan.period)}</span></div>
          <ul class="plan-features" style="margin-top:12px;">
            ${plan.features.map((f) => `<li>${esc(f)}</li>`).join('')}
          </ul>
        </div>
        <div class="row-actions" style="flex-direction:column;">
          <a
            class="btn wa-btn"
            style="text-align:center;text-decoration:none;margin-top:0;"
            href="${buildWhatsAppUrl(SALES_WHATSAPP, waMsg)}"
            target="_blank"
            rel="noopener"
          >
            Solicitar por WhatsApp
          </a>
          <button class="btn-outline" data-go="register" style="width:100%;">
            Crear cuenta de farmacia
          </button>
        </div>
      </div>
    `;
  }).join('');

  appEl.innerHTML = `
    <div class="card">
      <h2 style="margin-bottom:6px;">Planes para Farmacias</h2>
      <p class="muted" style="margin:0;">
        Red Farma es una plataforma de suscripción para farmacias. Empieza con prueba o activa un plan mensual para mantener tu perfil, promociones y presencia en el mapa.
      </p>
    </div>
    <div class="plans-grid">${cardsHtml}</div>
  `;

  appEl.querySelectorAll('[data-go]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.go));
  });
}

/* ---------- VISTA: DIRECTORIO PÚBLICO ---------- */
async function renderDirectory() {
  destroyMap();
  const [banners, pharmacies] = await Promise.all([
    getBanners(true),
    getPublicPharmacies(),
  ]);

  const bannersHtml = banners.length
    ? `<div class="banner-list">
        ${banners
          .map(
            (b) => `
          <div class="banner">
            ${
              b.image_url
                ? `<div class="banner-media">
                     <img src="${esc(b.image_url)}" alt="${esc(b.title || 'Banner')}" />
                   </div>`
                : ''
            }
            <div>
              <strong>${esc(b.title)}</strong>
              ${b.description ? `<div class="banner-desc">${esc(b.description)}</div>` : ''}
            </div>
          </div>`
          )
          .join('')}
      </div>`
    : '';

  const cardsHtml = pharmacies.length
    ? pharmacies
        .map(
          (p) => `
        <div class="card" style="margin-bottom:0;">
          <h3 style="margin-bottom:4px;">${esc(p.name)}</h3>
          <div class="muted">${esc(p.subtitle || '')}</div>
          <div class="muted" style="margin:6px 0 12px;">
            ${esc(p.parish)}, ${esc(p.municipality)}, ${esc(p.state)}
          </div>
          <div class="row-actions">
            <button class="btn-primary" data-view-pharmacy="${esc(p.id)}">
              Ver promociones y cotizar
            </button>
          </div>
        </div>`
        )
        .join('')
    : `<div class="card">No hay farmacias activas todavía.</div>`;

  appEl.innerHTML = `
    ${bannersHtml}
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <h2 style="margin:0;">Mapa de farmacias</h2>
        <span class="badge badge-active">${pharmacies.length} farmacias</span>
      </div>
      <div id="map"></div>
    </div>
    <div class="pharmacy-grid">${cardsHtml}</div>
  `;

  appEl.querySelectorAll('[data-view-pharmacy]').forEach((btn) => {
    btn.addEventListener('click', () =>
      navigate(`pharmacy/${btn.dataset.viewPharmacy}`)
    );
  });

  currentMap = L.map('map').setView(DEFAULT_CENTER, DEFAULT_ZOOM);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap',
  }).addTo(currentMap);

  const bounds = [];
  pharmacies.forEach((p) => {
    const lat = Number(p.lat);
    const lng = Number(p.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      bounds.push([lat, lng]);
      L.marker([lat, lng])
        .addTo(currentMap)
        .bindPopup(
          `<strong>${esc(p.name)}</strong><br/>${esc(p.parish)}, ${esc(p.municipality)}<br/>
           <a href="#pharmacy/${esc(p.id)}">Ver promociones y cotizar</a>`
        );
    }
  });
  if (bounds.length) {
    currentMap.fitBounds(bounds, { padding: [30, 30], maxZoom: 15 });
  }
}

/* ---------- VISTA: DETALLE PÚBLICO DE FARMACIA + COTIZACIÓN WHATSAPP ---------- */
async function renderPharmacyDetail(pharmacyId) {
  destroyMap();
  const [pharmacy, promotions] = await Promise.all([
    getPharmacyById(pharmacyId),
    getPromotionsByPharmacy(pharmacyId),
  ]);

  if (!pharmacy) {
    appEl.innerHTML = `<div class="card">Farmacia no encontrada. <button class="btn-outline" id="btnBackDir">Volver</button></div>`;
    document.getElementById('btnBackDir')?.addEventListener('click', () => navigate('directory'));
    return;
  }

  const promosHtml = promotions.length
    ? `<div class="pharmacy-grid">
        ${promotions
          .map(
            (pr) => `
          <div class="promo-card">
            ${
              pr.image_url
                ? `<img src="${esc(pr.image_url)}" alt="${esc(pr.title)}" />`
                : ''
            }
            <strong>${esc(pr.title)}</strong>
            ${pr.description ? `<p class="muted" style="margin:6px 0;">${esc(pr.description)}</p>` : ''}
            ${pr.price ? `<div style="font-weight:700;color:#0b5d3b;">${esc(pr.price)}</div>` : ''}
          </div>`
          )
          .join('')}
      </div>`
    : `<p class="muted">Esta farmacia aún no ha publicado promociones.</p>`;

  appEl.innerHTML = `
    <div class="card">
      <button class="btn-outline" id="btnBackDir" style="margin-bottom:12px;">← Volver al directorio</button>
      <h2 style="margin-bottom:4px;">${esc(pharmacy.name)}</h2>
      <div class="muted">${esc(pharmacy.subtitle || '')}</div>
      <div class="muted" style="margin-top:4px;">
        ${esc(pharmacy.parish)}, ${esc(pharmacy.municipality)}, ${esc(pharmacy.state)} · RIF: ${esc(pharmacy.tax_id || 'N/A')}
      </div>

      <div class="quote-box">
        <label for="quoteText">Escribe los medicamentos que deseas cotizar:</label>
        <textarea
          id="quoteText"
          rows="4"
          placeholder="Ej: 1 caja de Losartán 50mg, 1 Acetaminofén 500mg, 1 vitamina C..."
        ></textarea>
        <button type="button" id="btnSendQuote" class="wa-btn">
          Cotizar por WhatsApp
        </button>
      </div>
    </div>

    <div class="card">
      <h3>Promociones activas</h3>
      ${promosHtml}
    </div>
  `;

  document.getElementById('btnBackDir').addEventListener('click', () => navigate('directory'));

  document.getElementById('btnSendQuote').addEventListener('click', () => {
    const meds = document.getElementById('quoteText').value.trim();
    if (!meds) {
      alert('Por favor escribe los medicamentos que deseas cotizar.');
      return;
    }
    const message = `Hola ${pharmacy.name}, quisiera cotizar los siguientes medicamentos:\n\n${meds}`;
    window.open(buildWhatsAppUrl(pharmacy.whatsapp, message), '_blank');
  });
}

/* ---------- VISTA: LOGIN ---------- */
function renderLogin() {
  destroyMap();
  appEl.innerHTML = `
    <div class="card" style="max-width:420px;margin:20px auto;">
      <h2>Ingresar</h2>
      <form id="loginForm" style="display:grid;gap:12px;">
        <div>
          <label>Correo</label>
          <input id="loginEmail" type="email" required />
        </div>
        <div>
          <label>Contraseña</label>
          <input id="loginPassword" type="password" required />
        </div>
        <button type="submit" class="btn-primary">Entrar</button>
      </form>
    </div>
  `;

  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await signIn(
        document.getElementById('loginEmail').value.trim(),
        document.getElementById('loginPassword').value
      );
      await refreshAuth();
      navigate(currentIsMaster ? 'master' : 'portal');
    } catch (err) {
      alert(err.message || 'No se pudo iniciar sesión.');
    }
  });
}

/* ---------- VISTA: REGISTRO DE FARMACIA ---------- */
function renderRegister() {
  destroyMap();
  appEl.innerHTML = `
    <div class="card" style="max-width:760px;margin:0 auto;">
      <h2>Registrar tu farmacia en Red Farma</h2>
      <div class="notice-box">
        <strong>Servicio por suscripción:</strong> tu solicitud inicia con período de prueba y, tras verificarla, puedes elegir un plan mensual en <a href="#plans" style="color:inherit;font-weight:700;">Planes</a> para mantener tu farmacia activa y destacada.
      </div>
      <form id="registerForm" class="grid-2">
        <div>
          <label>Nombre de la farmacia *</label>
          <input id="regName" required />
        </div>
        <div>
          <label>RIF *</label>
          <input id="regTaxId" required placeholder="J-000000000" />
        </div>
        <div>
          <label>Correo *</label>
          <input id="regEmail" type="email" required />
        </div>
        <div>
          <label>Contraseña *</label>
          <input id="regPassword" type="password" minlength="6" required />
        </div>
        <div>
          <label>WhatsApp (con código de país) *</label>
          <input id="regWhatsapp" required placeholder="584121234567" />
        </div>
        <div>
          <label>Eslogan o subtítulo</label>
          <input id="regSubtitle" placeholder="Tu farmacia de confianza" />
        </div>
        <div class="grid-3" style="grid-column: 1 / -1;">
          <div>
            <label>Estado *</label>
            <input id="regState" required value="Mérida" />
          </div>
          <div>
            <label>Municipio *</label>
            <input id="regMunicipality" required value="Rangel" />
          </div>
          <div>
            <label>Parroquia *</label>
            <input id="regParish" required value="Mucuchíes" />
          </div>
        </div>
        <div style="grid-column: 1 / -1;">
          <label>Haz clic en el mapa para fijar la ubicación exacta de tu farmacia:</label>
          <div id="regMap"></div>
        </div>
        <div>
          <label>Latitud</label>
          <input id="regLat" type="number" step="any" required value="${DEFAULT_CENTER[0]}" />
        </div>
        <div>
          <label>Longitud</label>
          <input id="regLng" type="number" step="any" required value="${DEFAULT_CENTER[1]}" />
        </div>
        <div style="grid-column: 1 / -1;">
          <button type="submit" class="btn-primary" style="width:100%;padding:11px;">
            Enviar solicitud de registro
          </button>
        </div>
      </form>
    </div>
  `;

  currentMap = L.map('regMap').setView(DEFAULT_CENTER, DEFAULT_ZOOM);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap',
  }).addTo(currentMap);

  let marker = L.marker(DEFAULT_CENTER).addTo(currentMap);
  currentMap.on('click', (e) => {
    const { lat, lng } = e.latlng;
    document.getElementById('regLat').value = lat.toFixed(6);
    document.getElementById('regLng').value = lng.toFixed(6);
    marker.setLatLng([lat, lng]);
  });

  document.getElementById('registerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await signUpPharmacy({
        name: document.getElementById('regName').value.trim(),
        tax_id: document.getElementById('regTaxId').value.trim(),
        email: document.getElementById('regEmail').value.trim(),
        password: document.getElementById('regPassword').value,
        whatsapp: document.getElementById('regWhatsapp').value.trim(),
        subtitle: document.getElementById('regSubtitle').value.trim(),
        state: document.getElementById('regState').value.trim(),
        municipality: document.getElementById('regMunicipality').value.trim(),
        parish: document.getElementById('regParish').value.trim(),
        lat: Number(document.getElementById('regLat').value),
        lng: Number(document.getElementById('regLng').value),
      });
      alert('Solicitud enviada. Quedará visible en el mapa cuando el administrador la apruebe.');
      await refreshAuth();
      navigate('directory');
    } catch (err) {
      alert(err.message || 'No se pudo completar el registro.');
    }
  });
}

/* ---------- VISTA: PORTAL DE FARMACIA (PROMOCIONES CON FOTO) ---------- */
async function renderPortal() {
  destroyMap();
  if (!currentSession) return navigate('login');

  const pharmacy = await getMyPharmacy(currentSession.user.id);
  if (!pharmacy) {
    appEl.innerHTML = `<div class="card">No se encontró una farmacia asociada a esta cuenta.</div>`;
    return;
  }

  const promotions = await getPromotionsByPharmacy(pharmacy.id);

  const promosHtml = promotions.length
    ? `<div class="pharmacy-grid">
        ${promotions
          .map(
            (pr) => `
          <div class="promo-card">
            ${
              pr.image_url
                ? `<img src="${esc(pr.image_url)}" alt="${esc(pr.title)}" />`
                : ''
            }
            <strong>${esc(pr.title)}</strong>
            ${pr.description ? `<p class="muted" style="margin:6px 0;">${esc(pr.description)}</p>` : ''}
            ${pr.price ? `<div style="font-weight:700;color:#0b5d3b;margin-bottom:8px;">${esc(pr.price)}</div>` : ''}
            <button class="btn-danger" data-del-promo="${esc(pr.id)}">Borrar</button>
          </div>`
          )
          .join('')}
      </div>`
    : `<p class="muted">Todavía no tienes promociones publicadas.</p>`;

  appEl.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <div>
          <h2 style="margin-bottom:4px;">${esc(pharmacy.name)}</h2>
          <div class="muted">${esc(pharmacy.parish)}, ${esc(pharmacy.municipality)}, ${esc(pharmacy.state)} · Plan: <strong>${esc(pharmacy.plan_code || 'trial')}</strong></div>
        </div>
        <span class="badge badge-${esc(pharmacy.status)}">${esc(pharmacy.status)}</span>
      </div>
    </div>

    <div class="card">
      <h3>Publicar nueva promoción</h3>
      <form id="promoForm" class="grid-2">
        <div>
          <label>Título *</label>
          <input id="promoTitle" required placeholder="Ej: Combo antigripal" />
        </div>
        <div>
          <label>Precio / Oferta</label>
          <input id="promoPrice" placeholder="Ej: $5.00 o 20% OFF" />
        </div>
        <div style="grid-column: 1 / -1;">
          <label>Descripción</label>
          <textarea id="promoDesc" rows="2" placeholder="Detalles de la promoción..."></textarea>
        </div>
        <div style="grid-column: 1 / -1;">
          <label>Foto de la promoción (opcional, máx. 3 MB)</label>
          <input id="promoImage" type="file" accept="image/*,.jfif" />
        </div>
        <div style="grid-column: 1 / -1;">
          <button type="submit" class="btn-primary">Publicar promoción</button>
        </div>
      </form>
    </div>

    <div class="card">
      <h3>Mis promociones</h3>
      ${promosHtml}
    </div>
  `;

  document.getElementById('promoForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    const file = document.getElementById('promoImage')?.files?.[0] || null;
    btn.disabled = true;
    btn.textContent = 'Publicando...';

    try {
      validarImagenPromo(file);
      const imageUrl = file ? await uploadPromotionImage(file, pharmacy.id) : null;

      await createPromotion({
        pharmacy_id: pharmacy.id,
        title: document.getElementById('promoTitle').value.trim(),
        price: document.getElementById('promoPrice').value.trim() || null,
        description: document.getElementById('promoDesc').value.trim() || null,
        image_url: imageUrl,
      });
      renderPortal();
    } catch (err) {
      alert(err.message || 'No se pudo publicar.');
      btn.disabled = false;
      btn.textContent = 'Publicar promoción';
    }
  });

  appEl.querySelectorAll('[data-del-promo]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('¿Eliminar esta promoción?')) return;
      try {
        await deletePromotion(btn.dataset.delPromo);
        renderPortal();
      } catch (err) {
        alert(err.message || 'No se pudo borrar.');
      }
    });
  });
}

/* ---------- VISTA: PANEL MAESTRO ---------- */
async function renderMaster() {
  destroyMap();
  if (!currentIsMaster) return navigate('directory');

  const [pharmacies, banners] = await Promise.all([
    getAllPharmacies(),
    getBanners(false),
  ]);

  const rowsHtml = pharmacies
    .map(
      (p) => `
      <tr>
        <td>
          <strong>${esc(p.name)}</strong><br/>
          <span class="muted">${esc(p.email || '')}</span>
        </td>
        <td>${esc(p.parish)}, ${esc(p.municipality)}, ${esc(p.state)}</td>
        <td><span class="badge badge-active">${esc(p.plan_code || 'trial')}</span></td>
        <td><span class="badge badge-${esc(p.status)}">${esc(p.status)}</span></td>
        <td class="row-actions">
          ${
            p.status !== 'active'
              ? `<button class="btn-primary" data-approve="${esc(p.id)}">Aprobar</button>`
              : ''
          }
          <button class="btn-outline" data-edit='${esc(JSON.stringify(p))}'>Editar</button>
          <button class="btn-outline" data-view-pharmacy="${esc(p.id)}">Ver</button>
          <button class="btn-danger" data-delete-pharmacy="${esc(p.id)}" data-name="${esc(p.name)}">Eliminar</button>
        </td>
      </tr>`
    )
    .join('');

  const bannersHtml = banners
    .map(
      (b) => `
      <div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:10px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:12px;flex:1;min-width:220px;">
          ${
            b.image_url
              ? `<img src="${esc(b.image_url)}" alt="${esc(b.title || 'Banner')}" style="width:96px;height:60px;object-fit:contain;background:#f6faf8;padding:4px;border-radius:8px;border:1px solid #e6eee9;flex-shrink:0;" />`
              : ''
          }
          <div>
            <strong>${esc(b.title)}</strong>
            <div class="muted">${b.is_active ? 'Activo' : 'Oculto'}${b.description ? ' — ' + esc(b.description) : ''}</div>
          </div>
        </div>
        <div class="row-actions">
          <button class="btn-outline" data-toggle-banner="${esc(b.id)}" data-next="${!b.is_active}">
            ${b.is_active ? 'Ocultar' : 'Mostrar'}
          </button>
          <button class="btn-danger" data-del-banner="${esc(b.id)}">Borrar</button>
        </div>
      </div>`
    )
    .join('');

  appEl.innerHTML = `
    <div class="card">
      <h2>Panel Maestro — Aprobaciones y Farmacias</h2>
      <div style="overflow-x:auto;">
        <table>
          <thead>
            <tr>
              <th>Farmacia</th>
              <th>Ubicación</th>
              <th>Plan</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>${rowsHtml || '<tr><td colspan="5" class="muted">Sin farmacias registradas aún.</td></tr>'}</tbody>
        </table>
      </div>
    </div>

    <div class="card">
      <h2>Banners globales</h2>
      <form id="bannerForm" class="grid-2" style="margin-bottom:14px;">
        <div>
          <label>Título *</label>
          <input id="bannerTitle" placeholder="Título *" required />
        </div>
        <div>
          <label>Descripción</label>
          <input id="bannerDesc" placeholder="Descripción" />
        </div>
        <div style="grid-column: 1 / -1;">
          <label>Imagen del banner (opcional, máx. 3 MB)</label>
          <input id="bannerImage" type="file" accept="image/*,.jfif" />
        </div>
        <div style="grid-column: 1 / -1;">
          <button type="submit" class="btn-primary">Crear banner</button>
        </div>
      </form>
      ${bannersHtml || '<p class="muted">No hay banners creados.</p>'}
    </div>
  `;

  appEl.querySelectorAll('[data-approve]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await updatePharmacy(btn.dataset.approve, { status: 'active' });
        renderMaster();
      } catch (err) {
        alert(err.message);
      }
    });
  });

  appEl.querySelectorAll('[data-view-pharmacy]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(`pharmacy/${btn.dataset.viewPharmacy}`));
  });

  appEl.querySelectorAll('[data-edit]').forEach((btn) => {
    btn.addEventListener('click', () => openEditModal(JSON.parse(btn.dataset.edit)));
  });

  appEl.querySelectorAll('[data-delete-pharmacy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.deletePharmacy;
      const name = btn.dataset.name || 'esta farmacia';
      const typed = prompt(
        `Vas a eliminar permanentemente "${name}".\nEscribe ELIMINAR para confirmar:`
      );
      if (typed !== 'ELIMINAR') return;

      try {
        await deletePharmacy(id);
        renderMaster();
      } catch (err) {
        alert(err.message || 'No se pudo eliminar la farmacia.');
      }
    });
  });

  document.getElementById('bannerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    const file = document.getElementById('bannerImage')?.files?.[0] || null;
    btn.disabled = true;
    btn.textContent = 'Guardando...';

    try {
      validarImagenPromo(file);
      const imageUrl = file
        ? await uploadBannerImage(file, currentSession.user.id)
        : null;

      await createBanner({
        title: document.getElementById('bannerTitle').value.trim(),
        description: document.getElementById('bannerDesc').value.trim(),
        image_url: imageUrl,
      });
      renderMaster();
    } catch (err) {
      alert(err.message);
      btn.disabled = false;
      btn.textContent = 'Crear banner';
    }
  });

  appEl.querySelectorAll('[data-toggle-banner]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await toggleBanner(btn.dataset.toggleBanner, btn.dataset.next === 'true');
        renderMaster();
      } catch (err) {
        alert(err.message);
      }
    });
  });

  appEl.querySelectorAll('[data-del-banner]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('¿Borrar banner?')) return;
      try {
        await deleteBanner(btn.dataset.delBanner);
        renderMaster();
      } catch (err) {
        alert(err.message);
      }
    });
  });
}

/* ---------- MODAL EDITAR FARMACIA ---------- */
const editModal = document.getElementById('editModal');

function openEditModal(p) {
  document.getElementById('editId').value = p.id;
  document.getElementById('editName').value = p.name || '';
  document.getElementById('editWhatsapp').value = p.whatsapp || '';
  document.getElementById('editState').value = p.state || '';
  document.getElementById('editMunicipality').value = p.municipality || '';
  document.getElementById('editParish').value = p.parish || '';
  document.getElementById('editStatus').value = p.status || 'pending';
  document.getElementById('editPlan').value = p.plan_code || 'trial';
  document.getElementById('editLat').value = p.lat ?? DEFAULT_CENTER[0];
  document.getElementById('editLng').value = p.lng ?? DEFAULT_CENTER[1];
  editModal.classList.add('open');
}

document.getElementById('btnCloseModal').addEventListener('click', () => {
  editModal.classList.remove('open');
});

document.getElementById('editPharmacyForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await updatePharmacy(document.getElementById('editId').value, {
      name: document.getElementById('editName').value.trim(),
      whatsapp: document.getElementById('editWhatsapp').value.trim(),
      state: document.getElementById('editState').value.trim(),
      municipality: document.getElementById('editMunicipality').value.trim(),
      parish: document.getElementById('editParish').value.trim(),
      status: document.getElementById('editStatus').value,
      plan_code: document.getElementById('editPlan').value,
      lat: Number(document.getElementById('editLat').value),
      lng: Number(document.getElementById('editLng').value),
    });
    editModal.classList.remove('open');
    renderMaster();
  } catch (err) {
    alert(err.message || 'No se pudo guardar.');
  }
});

/* ---------- ROUTER ---------- */
async function renderRoute() {
  const { name, param } = getRoute();
  try {
    if (name === 'plans') return renderPlans();
    if (name === 'login') return renderLogin();
    if (name === 'register') return renderRegister();
    if (name === 'portal') return await renderPortal();
    if (name === 'master') return await renderMaster();
    if (name === 'pharmacy' && param) return await renderPharmacyDetail(param);
    return await renderDirectory();
  } catch (err) {
    console.error(err);
    appEl.innerHTML = `<div class="card">Error: ${esc(err.message || err)}</div>`;
  }
}

window.addEventListener('hashchange', renderRoute);

(async function init() {
  await refreshAuth();
  await renderRoute();
})();
```[cite: 7]
