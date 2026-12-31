let consultasPagina = 1;
let consultasBuscarTimer = null;
let consultasMeta = {
  total: 0,
  pagina: 1,
  limite: 10,
  total_paginas: 1,
  vista: "activas",
  origen_cliente: null
};
const LIMITE_CONSULTAS_AGRUPADAS = 10;
let clientesPagina = 1;
let clientesBuscarTimer = null;
let clientesMeta = {
  total: 0,
  pagina: 1,
  limite: 3,
  total_paginas: 1,
  rubro: null,
  dias: null,
  origen_alta: null
};
const LIMITE_CLIENTES_INICIO = 3;
const LIMITE_CLIENTES_LISTA = 15;

const RUBROS_CLIENTE_LABEL = {
  sin_rubro: "Sin rubro",
  arquitecto: "Arquitectos",
  ingeniero: "Ingenieros",
  electricista: "Electricistas",
  diseñador_interiores: "Diseñadores de interiores",
  constructor: "Constructores",
  municipalidad: "Municipalidad / Alumbrado",
  empresa_industrial: "Empresa industrial",
  comercio: "Comercios",
  cliente_mostrador: "Cliente mostrador",
  disenador_inmobiliario: "Diseñador inmobiliario",
  otro: "Otros"
};
let empleadosGlobal = [];
let empleadosPagina = 1;
let empleadosBuscarTimer = null;
let empleadosMeta = { total: 0, pagina: 1, limite: 10, total_paginas: 1 };
const LIMITE_EMPLEADOS_LISTA = 10;
let consultaActualId = null;
let chartEstados = null;
let chartTipos = null;

const COLORES_ITUARTE = {
  rojo: "#c62828",
  rojoOscuro: "#8e0000",
  rojoClaro: "#ef5350",
  gris: "#64748b",
  grisClaro: "#e2e8f0",
  ambar: "#f59e0b",
  verde: "#2e7d32",
  slate: "#475569"
};

const COLORES_ESTADO_CHART = {
  pendiente: "#f59e0b",
  en_proceso: "#c62828",
  finalizado: "#2e7d32",
  cancelado: "#94a3b8"
};
const LIMITE_TABLA = 20;

function paginarLista(lista, pagina, limite) {
  const total = lista.length;
  const totalPaginas = Math.max(1, Math.ceil(total / limite));
  const pag = Math.min(Math.max(1, pagina), totalPaginas);
  const inicio = (pag - 1) * limite;
  return {
    items: lista.slice(inicio, inicio + limite),
    total,
    pagina: pag,
    limite,
    total_paginas: totalPaginas
  };
}

function renderPaginacionTabla(containerId, data, fnCambiarPagina) {
  const el = document.getElementById(containerId);
  if (!el) return;

  if (data.total === 0) {
    el.innerHTML = "<small>No hay resultados</small>";
    return;
  }

  const desde = (data.pagina - 1) * data.limite + 1;
  const hasta = Math.min(data.pagina * data.limite, data.total);

  el.innerHTML = `
    <small>Mostrando ${desde}-${hasta} de ${data.total}</small>
    <div style="display:flex;gap:8px;flex-wrap:wrap;">
      <button class="btn btn-secondary btn-sm" ${data.pagina <= 1 ? "disabled" : ""}
        onclick="${fnCambiarPagina}(${data.pagina - 1})">Anterior</button>
      <span style="align-self:center;font-size:13px;color:#64748b;">Página ${data.pagina} de ${data.total_paginas}</span>
      <button class="btn btn-secondary btn-sm" ${data.pagina >= data.total_paginas ? "disabled" : ""}
        onclick="${fnCambiarPagina}(${data.pagina + 1})">Siguiente</button>
    </div>
  `;
}

const usuario = verificarSesion(["admin", "empleado"]);
if (!usuario) throw new Error("Sin sesión");

const esGerente = usuario.rol === "admin";
let miEmpleadoId = null;
let consultaModalActual = null;
let marketingTabActiva = "calendario";
let avisoMarketingDia = null;
let modalMarketingMostradoEnEstaPagina = false;

document.getElementById("nombreUsuario").textContent =
  usuario.nombre + " " + (usuario.apellido || "");
document.getElementById("rolUsuario").textContent = etiquetaRol(usuario.rol);

function configurarInterfazPorRol() {
  const sidebar = document.querySelector(".sidebar");
  const subtitulo = document.getElementById("sidebarSubtitulo");
  const menuDash = document.getElementById("menuDashboardText");
  const menuDashIcon = document.getElementById("menuDashboardIcon");
  const filtroConsultas = document.getElementById("filtroEstadoConsulta");
  const periodoCliente = document.getElementById("filtroPeriodoCliente");

  if (esGerente) {
    document.getElementById("menuEmpleados").style.display = "flex";
    document.getElementById("menuEquipo")?.style.setProperty("display", "flex");
    document.getElementById("panelCampanas").style.display = "block";
    document.getElementById("panelGestionDiasCalendario").style.display = "block";
    document.getElementById("tabPlantillasMarketing").style.display = "inline-flex";
    document.getElementById("tabRegistroMarketing")?.style.setProperty("display", "inline-flex");
    document.getElementById("dashboardGerente").style.display = "block";
    document.getElementById("dashboardEmpleado").style.display = "none";
    if (subtitulo) subtitulo.textContent = "Panel gerencial";
    sidebar?.classList.add("sidebar-gerente");
    return;
  }

  sidebar?.classList.add("sidebar-operativo");
  if (subtitulo) subtitulo.textContent = "Panel operativo";
  if (menuDash) menuDash.textContent = "Mi día";
  if (menuDashIcon) menuDashIcon.className = "fa fa-sun";

  document.getElementById("menuReportes").style.display = "none";
  document.getElementById("dashboardGerente").style.display = "none";
  document.getElementById("dashboardEmpleado").style.display = "block";
  document.getElementById("introConsultas").style.display = "block";
  document.getElementById("introSeguimientos").style.display = "block";
  document.getElementById("panelSeguimientosRecientes").style.display = "block";
  document.getElementById("tituloSeccionConsultas").textContent = "Mis consultas";

  const tabCampanas = document.querySelector('[data-marketing-tab="campanas"]');
  if (tabCampanas) tabCampanas.style.display = "none";

  if (filtroConsultas) {
    filtroConsultas.innerHTML = `
      <option value="operativas_30" selected>Mis consultas + sin asignar (30 días)</option>
      <option value="mias">Solo mis consultas activas</option>
      <option value="sin_asignar">Sin asignar (para tomar)</option>
      <option value="pendiente">Pendientes (mías + sin asignar)</option>
      <option value="en_proceso">En proceso (mías + sin asignar)</option>
      <option value="finalizado">Mis consultas finalizadas</option>
    `;
  }

  if (periodoCliente) {
    [...periodoCliente.options].forEach(opt => {
      if (opt.value === "0") opt.remove();
    });
  }

  marketingTabActiva = "oportunidades";
}

function tituloDesdeMenuItem(btn) {
  const clone = btn.cloneNode(true);
  clone.querySelectorAll(".menu-badge-marketing, .menu-badge").forEach((el) => el.remove());
  return clone.textContent.replace(/\s+/g, " ").trim();
}

function irASeccion(seccion, tabMarketing) {
  const btn = document.querySelector(`.menu-item[data-section="${seccion}"]`);
  if (btn) btn.click();
  if (seccion === "marketing" && tabMarketing) {
    cambiarTabMarketing(tabMarketing);
  }
}

function paramsConsultasPorRol(filtro) {
  const params = { asignacion: null, vista: null, estado: null, dias: null };

  if (esGerente) {
    if (filtro === "activas" || filtro === "activas_todas") {
      params.vista = "activas";
      if (filtro === "activas") params.dias = "30";
    } else if (filtro === "todas") {
      params.vista = "todas";
    } else {
      params.estado = filtro;
    }
    return params;
  }

  switch (filtro) {
    case "operativas_30":
      params.asignacion = "operativas";
      params.vista = "activas";
      params.dias = "30";
      break;
    case "mias":
      params.asignacion = "mias";
      params.vista = "activas";
      break;
    case "sin_asignar":
      params.asignacion = "sin_asignar";
      params.vista = "activas";
      break;
    case "pendiente":
    case "en_proceso":
      params.asignacion = "operativas";
      params.estado = filtro;
      break;
    case "finalizado":
      params.asignacion = "mias";
      params.estado = "finalizado";
      break;
    default:
      params.asignacion = "operativas";
      params.vista = "activas";
      params.dias = "30";
  }
  return params;
}

configurarInterfazPorRol();

document.querySelectorAll(".menu-item[data-section]").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".menu-item").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    document.querySelectorAll(".section").forEach(s => s.classList.remove("active"));
    document.getElementById(btn.dataset.section).classList.add("active");
    document.getElementById("tituloSeccion").textContent = tituloDesdeMenuItem(btn);
    if (avisoMarketingVisible(avisoMarketingDia)) ubicarHubMarketingSegunSeccion();
    if (btn.dataset.section === "marketing") cambiarTabMarketing(marketingTabActiva || "calendario");
    if (btn.dataset.section === "catalogo") {
      volverListaCatalogo(false);
      cargarCategoriasCatalogo().then(() => cargarCatalogoProductos());
    }
    if (btn.dataset.section === "proximamente") {
      volverListaProximamente(false);
      cargarProximamenteItems();
    }
    if (btn.dataset.section === "equipo" && esGerente) {
      cerrarModalEquipo();
      cargarDesempenoEquipo();
    }
  });
});

function formatearFechaHoraCRM(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

let equipoCache = { empleados: [], dias: 30 };

const EQUIPO_PALETA = [
  { bg: "linear-gradient(135deg,#e53935,#b71c1c)", accent: "#c62828", soft: "#ffebee" },
  { bg: "linear-gradient(135deg,#1e88e5,#0d47a1)", accent: "#1565c0", soft: "#e3f2fd" },
  { bg: "linear-gradient(135deg,#43a047,#1b5e20)", accent: "#2e7d32", soft: "#e8f5e9" },
  { bg: "linear-gradient(135deg,#8e24aa,#4a148c)", accent: "#7b1fa2", soft: "#f3e5f5" },
  { bg: "linear-gradient(135deg,#fb8c00,#e65100)", accent: "#ef6c00", soft: "#fff3e0" },
  { bg: "linear-gradient(135deg,#00acc1,#006064)", accent: "#00838f", soft: "#e0f7fa" },
  { bg: "linear-gradient(135deg,#d81b60,#880e4f)", accent: "#c2185b", soft: "#fce4ec" },
  { bg: "linear-gradient(135deg,#5e35b1,#311b92)", accent: "#512da8", soft: "#ede7f6" },
  { bg: "linear-gradient(135deg,#f4511e,#bf360c)", accent: "#e64a19", soft: "#fbe9e7" },
  { bg: "linear-gradient(135deg,#3949ab,#1a237e)", accent: "#303f9f", soft: "#e8eaf6" }
];

function temaEquipoEmpleado(empleadoId) {
  const i = (parseInt(empleadoId, 10) || 0) % EQUIPO_PALETA.length;
  return EQUIPO_PALETA[i];
}

function inicialesEquipo(nombre, apellido) {
  const a = (nombre || "").trim()[0] || "";
  const b = (apellido || "").trim()[0] || "";
  return (a + b).toUpperCase() || "?";
}

function metricaEquipoHtml(icono, etiqueta, valor, colorAccent) {
  return `<div class="equipo-metrica" style="--equipo-metrica-color:${colorAccent}">
    <span class="equipo-metrica-icono"><i class="fa ${icono}"></i></span>
    <div class="equipo-metrica-texto">
      <span class="equipo-metrica-valor">${valor}</span>
      <span class="equipo-metrica-etiq">${escaparHtml(etiqueta)}</span>
    </div>
  </div>`;
}

function chipEquipo(valor, etiqueta, color) {
  return `<span class="equipo-chip" style="--chip-color:${color}"><b>${valor}</b> ${escaparHtml(etiqueta)}</span>`;
}

function cerrarModalEquipo() {
  document.getElementById("modalEquipoDesempeno")?.classList.remove("open");
}

function abrirDetalleEquipo(empleadoId) {
  const r = equipoCache.empleados.find((e) => e.empleado_id === empleadoId);
  if (!r) return;
  renderDetalleEquipo(r);
  document.getElementById("modalEquipoDesempeno")?.classList.add("open");
}

function renderFilaEquipo(r, i) {
  const nom = `${escaparHtml(r.nombre)} ${escaparHtml(r.apellido || "")}`.trim();
  const meta = [r.cargo, r.sucursal].filter(Boolean).join(" · ");
  const tema = temaEquipoEmpleado(r.empleado_id);
  const inactiva =
    r.logins_periodo === 0 &&
    r.presupuestos_enviados === 0 &&
    r.consultas_atendidas === 0 &&
    r.seguimientos === 0;
  const badge =
    i === 0 && !inactiva
      ? '<span class="equipo-badge-top">Mayor actividad</span>'
      : inactiva
        ? '<span class="equipo-badge-muted">Sin actividad</span>'
        : "";

  return `<button type="button" class="equipo-fila${inactiva ? " equipo-fila-inactiva" : ""}"
    data-equipo-id="${r.empleado_id}" style="--equipo-accent:${tema.accent};--equipo-soft:${tema.soft}">
    <span class="equipo-avatar equipo-avatar-sm" style="background:${tema.bg}" aria-hidden="true">${escaparHtml(inicialesEquipo(r.nombre, r.apellido))}</span>
    <span class="equipo-fila-main">
      <span class="equipo-summary-nombre">${nom} ${badge}</span>
      ${meta ? `<span class="equipo-summary-meta">${escaparHtml(meta)}</span>` : ""}
    </span>
    <span class="equipo-summary-chips">
      ${chipEquipo(r.logins_periodo, "accesos", tema.accent)}
      ${chipEquipo(r.presupuestos_enviados, "presup.", tema.accent)}
      ${chipEquipo(r.consultas_atendidas, "atend.", tema.accent)}
      ${chipEquipo(r.consultas_finalizadas, "fin.", tema.accent)}
    </span>
    <i class="fa fa-chevron-right equipo-fila-flecha" aria-hidden="true"></i>
  </button>`;
}

function renderDetalleEquipo(r) {
  const nom = `${escaparHtml(r.nombre)} ${escaparHtml(r.apellido || "")}`.trim();
  const meta = [r.cargo, r.sucursal].filter(Boolean).join(" · ");
  const tema = temaEquipoEmpleado(r.empleado_id);
  const c = tema.accent;
  const box = document.getElementById("equipoDetalleContenido");
  if (!box) return;

  box.innerHTML = `
    <header class="equipo-detalle-hero panel" style="background:${tema.soft};border-color:${c}">
      <div class="equipo-avatar equipo-avatar-lg" style="background:${tema.bg}" aria-hidden="true">${escaparHtml(inicialesEquipo(r.nombre, r.apellido))}</div>
      <div class="equipo-detalle-hero-texto">
        <h2>${nom}</h2>
        ${meta ? `<p class="equipo-detalle-meta">${escaparHtml(meta)}</p>` : ""}
        <p class="equipo-ultimo-acceso"><i class="fa fa-clock" aria-hidden="true"></i><span>Último acceso: ${formatearFechaHoraCRM(r.ultimo_acceso)} · ${r.logins_periodo} ingreso(s) en ${equipoCache.dias} días</span></p>
      </div>
    </header>
    <div class="equipo-detalle-secciones">
      <section class="panel equipo-panel-color" style="--equipo-panel:${c}">
        <h3><i class="fa fa-chart-line"></i> Consultas y ventas</h3>
        <div class="equipo-metricas equipo-metricas-detalle">
          ${metricaEquipoHtml("fa-file-invoice-dollar", "Presupuestos enviados", r.presupuestos_enviados, c)}
          ${metricaEquipoHtml("fa-headset", "Consultas atendidas", r.consultas_atendidas, c)}
          ${metricaEquipoHtml("fa-check-circle", "Finalizadas", r.consultas_finalizadas, c)}
          ${metricaEquipoHtml("fa-ban", "Canceladas", r.consultas_canceladas, c)}
        </div>
      </section>
      <section class="panel equipo-panel-color" style="--equipo-panel:${c}">
        <h3><i class="fa fa-globe"></i> Consultas web</h3>
        <div class="equipo-metricas equipo-metricas-detalle">
          ${metricaEquipoHtml("fa-inbox", "Tomadas / movidas", r.web_tomadas, c)}
          ${metricaEquipoHtml("fa-comment-dots", "Con seguimiento", r.web_atendidas, c)}
          ${metricaEquipoHtml("fa-flag-checkered", "Finalizadas", r.web_finalizadas, c)}
        </div>
      </section>
      <section class="panel equipo-panel-color" style="--equipo-panel:${c}">
        <h3><i class="fa fa-clipboard-list"></i> Registro en CRM</h3>
        <div class="equipo-metricas equipo-metricas-detalle">
          ${metricaEquipoHtml("fa-sticky-note", "Seguimientos", r.seguimientos, c)}
          ${metricaEquipoHtml("fa-user-plus", "Clientes mostrador", r.clientes_mostrador, c)}
          ${metricaEquipoHtml("fa-paper-plane", "Marketing enviado", r.marketing_enviados, c)}
        </div>
      </section>
    </div>`;
}

async function cargarDesempenoEquipo() {
  if (!esGerente) return;
  const dias = document.getElementById("filtroDiasEquipo")?.value || "30";
  const grid = document.getElementById("equipoGrid");
  const totales = document.getElementById("equipoTotales");
  const resumen = document.getElementById("resumenDesempenoEquipo");
  const avisoMigracion = document.getElementById("equipoAvisoMigracion");
  const errBox = document.getElementById("equipoErrorApi");
  if (!grid) return;

  if (errBox) errBox.style.display = "none";
  grid.innerHTML = `<p class="equipo-cargando">Cargando desempeño del equipo…</p>`;
  if (totales) totales.innerHTML = "";

  try {
    const data = await apiGet("/dashboard/equipo?dias=" + encodeURIComponent(dias));
    if (avisoMigracion) {
      if (data.migracion_pendiente) {
        avisoMigracion.hidden = false;
        avisoMigracion.textContent =
          "Los contadores de accesos al CRM y marketing por persona se activan cuando el administrador del sistema aplique la actualización de base de datos en el servidor.";
      } else {
        avisoMigracion.hidden = true;
        avisoMigracion.textContent = "";
      }
    }

    const lista = (data.empleados || []).filter((r) => {
      const cargo = String(r.cargo || "").toLowerCase();
      const rol = String(r.rol_usuario || "empleado").toLowerCase();
      return rol === "empleado" && !cargo.includes("gerente");
    });
    equipoCache = { empleados: lista, dias: data.dias };
    cerrarModalEquipo();

    if (resumen) {
      resumen.textContent =
        `${lista.length} empleado(s) comercial(es) · últimos ${data.dias} días · sin incluir gerencia.`;
    }

    if (totales && lista.length) {
      const sum = (k) => lista.reduce((a, r) => a + (r[k] || 0), 0);
      const cols = [
        { k: "logins_periodo", label: "Accesos", cls: "t-acc" },
        { k: "presupuestos_enviados", label: "Presupuestos", cls: "t-pres" },
        { k: "consultas_atendidas", label: "Atendidas", cls: "t-at" },
        { k: "consultas_finalizadas", label: "Finalizadas", cls: "t-fin" },
        { k: "marketing_enviados", label: "Marketing", cls: "t-mkt" }
      ];
      totales.innerHTML = cols
        .map(
          (col) =>
            `<article class="equipo-total-card ${col.cls}"><strong>${sum(col.k)}</strong><span>${col.label}</span></article>`
        )
        .join("");
    }

    if (!lista.length) {
      grid.innerHTML = `<p class="equipo-vacio">No hay empleados con rol comercial. Creálos en Empleados (rol distinto de gerencia).</p>`;
      return;
    }

    grid.innerHTML = lista.map(renderFilaEquipo).join("");
    grid.querySelectorAll(".equipo-fila").forEach((btn) => {
      btn.addEventListener("click", () => {
        abrirDetalleEquipo(parseInt(btn.dataset.equipoId, 10));
      });
    });
  } catch (e) {
    grid.innerHTML = "";
    const msg = e.message || "Error al cargar";
    if (errBox) {
      errBox.style.display = "block";
      const es404 = /no encontrada|404|npm start/i.test(msg);
      errBox.innerHTML = es404
        ? `<p><strong>No se pudo conectar con la API de desempeño.</strong></p>
           <p>${escaparHtml(msg)}</p>
           <ol style="margin:10px 0 0 18px;line-height:1.5;">
             <li>En PowerShell: <code>cd backend</code> → <code>npm start</code> (debe decir <em>Desempeño equipo: GET /dashboard/equipo</em>).</li>
             <li>Si ya está corriendo, cerrá otras ventanas con Node (puerto 3000 ocupado = servidor viejo).</li>
             <li>Pulsá el botón rojo <strong>Actualizar</strong> abajo (no alcanza con F5 si no recargás datos).</li>
           </ol>`
        : `<p>${escaparHtml(msg)}</p>`;
    }
    mostrarToast(msg, true);
  }
}

document.getElementById("btnActualizarEquipo")?.addEventListener("click", () => cargarDesempenoEquipo());
document.getElementById("filtroDiasEquipo")?.addEventListener("change", () => cargarDesempenoEquipo());
window.cerrarModalEquipo = cerrarModalEquipo;
document.getElementById("modalEquipoDesempeno")?.addEventListener("click", (e) => {
  if (e.target.id === "modalEquipoDesempeno") cerrarModalEquipo();
});

function mostrarToast(msg, esError) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.className = "toast show" + (esError ? " error" : "");
  setTimeout(() => t.classList.remove("show"), 3000);
}

async function cargarDashboard() {
  try {
    const data = await apiGet("/dashboard");

    if (data.tipo === "operativo") {
      await renderDashboardOperativo(data);
      return;
    }

    renderDashboardGerencial(data);
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

function renderDashboardGerencial(data) {
  const estados = { pendiente: 0, en_proceso: 0, finalizado: 0, cancelado: 0 };
  (data.por_estado || []).forEach(e => { estados[e.estado] = e.cantidad; });
  const totalConsultas = Object.values(estados).reduce((a, b) => a + b, 0);

  const bienvenida = document.getElementById("dashGerenteBienvenida");
  if (bienvenida) {
    bienvenida.textContent = `${usuario.nombre}, acá tenés el pulso comercial de Ituarte al ${new Date().toLocaleDateString("es-AR")}.`;
  }

  const labelTotal = document.getElementById("dashTotalConsultasLabel");
  if (labelTotal) labelTotal.textContent = `${totalConsultas} consultas en total`;

  document.getElementById("kpiDashboardGerente").innerHTML = `
    <article class="dash-kpi dash-kpi-principal">
      <div class="dash-kpi-icono"><i class="fa fa-users"></i></div>
      <div><strong>${data.total_clientes}</strong><span>Clientes activos</span></div>
    </article>
    <article class="dash-kpi">
      <div class="dash-kpi-icono"><i class="fa fa-bolt"></i></div>
      <div><strong>${data.consultas_activas}</strong><span>Consultas activas</span></div>
    </article>
    <article class="dash-kpi dash-kpi-alerta">
      <div class="dash-kpi-icono"><i class="fa fa-clock"></i></div>
      <div><strong>${estados.pendiente}</strong><span>Pendientes</span></div>
    </article>
    <article class="dash-kpi">
      <div class="dash-kpi-icono"><i class="fa fa-user-slash"></i></div>
      <div><strong>${data.consultas_sin_asignar}</strong><span>Sin asignar</span></div>
    </article>
    <article class="dash-kpi">
      <div class="dash-kpi-icono"><i class="fa fa-calendar-day"></i></div>
      <div><strong>${data.consultas_hoy}</strong><span>Consultas hoy</span></div>
    </article>
    <article class="dash-kpi">
      <div class="dash-kpi-icono"><i class="fa fa-calendar-week"></i></div>
      <div><strong>${data.consultas_semana}</strong><span>Últimos 7 días</span></div>
    </article>
    <article class="dash-kpi">
      <div class="dash-kpi-icono"><i class="fa fa-bullhorn"></i></div>
      <div><strong>${data.envios_marketing_30d}</strong><span>Contactos marketing (30d)</span></div>
    </article>
    <article class="dash-kpi">
      <div class="dash-kpi-icono"><i class="fa fa-file-invoice-dollar"></i></div>
      <div><strong>${data.clientes_cuenta_corriente}</strong><span>Cta. cte. activas</span></div>
    </article>
  `;

  const leyenda = document.getElementById("leyendaEstadosDash");
  if (leyenda) {
    const items = [
      { key: "pendiente", label: "Pendientes" },
      { key: "en_proceso", label: "En proceso" },
      { key: "finalizado", label: "Finalizadas" },
      { key: "cancelado", label: "Canceladas" }
    ];
    leyenda.innerHTML = items.map(it => `
      <div class="dash-leyenda-item">
        <span class="dash-leyenda-punto" style="background:${COLORES_ESTADO_CHART[it.key]}"></span>
        <span>${it.label}</span>
        <strong>${estados[it.key]}</strong>
      </div>
    `).join("");
  }

  const ctxEstados = document.getElementById("graficoEstados");
  if (ctxEstados) {
    if (chartEstados) chartEstados.destroy();
    chartEstados = new Chart(ctxEstados, {
      type: "doughnut",
      data: {
        labels: ["Pendientes", "En proceso", "Finalizadas", "Canceladas"],
        datasets: [{
          data: [estados.pendiente, estados.en_proceso, estados.finalizado, estados.cancelado],
          backgroundColor: [
            COLORES_ESTADO_CHART.pendiente,
            COLORES_ESTADO_CHART.en_proceso,
            COLORES_ESTADO_CHART.finalizado,
            COLORES_ESTADO_CHART.cancelado
          ],
          borderWidth: 0,
          hoverOffset: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "68%",
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "#1e293b",
            titleFont: { family: "Work Sans" },
            bodyFont: { family: "Work Sans" }
          }
        }
      }
    });
  }

  const tipos = data.por_tipo || [];
  const ctxTipos = document.getElementById("graficoTipos");
  if (ctxTipos) {
    if (chartTipos) chartTipos.destroy();
    if (!tipos.length) {
      ctxTipos.parentElement.innerHTML = "<p class='consultas-vacio'>Sin consultas por tipo todavía.</p>";
    } else {
      if (!ctxTipos.parentElement.querySelector("canvas")) {
        ctxTipos.parentElement.innerHTML = '<canvas id="graficoTipos"></canvas>';
      }
      const canvasTipos = document.getElementById("graficoTipos");
      const coloresTipo = tipos.map((_, i) => {
        const opacidad = 1 - i * 0.12;
        return i === 0 ? COLORES_ITUARTE.rojo : `rgba(198, 40, 40, ${Math.max(0.35, opacidad)})`;
      });
      chartTipos = new Chart(canvasTipos, {
        type: "bar",
        data: {
          labels: tipos.map(t => t.nombre),
          datasets: [{
            label: "Consultas",
            data: tipos.map(t => t.cantidad),
            backgroundColor: coloresTipo,
            borderRadius: 8,
            barThickness: 22
          }]
        },
        options: {
          indexAxis: "y",
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: {
              beginAtZero: true,
              grid: { color: "#f1f5f9" },
              ticks: { color: COLORES_ITUARTE.gris, font: { family: "Work Sans" } }
            },
            y: {
              grid: { display: false },
              ticks: { color: COLORES_ITUARTE.slate, font: { family: "Work Sans", size: 11 } }
            }
          }
        }
      });
    }
  }

  const rubros = data.por_rubro || [];
  const maxRubro = rubros.reduce((m, r) => Math.max(m, r.cantidad), 1);
  const listaRubros = document.getElementById("listaRubrosDash");
  if (listaRubros) {
    if (!rubros.length) {
      listaRubros.innerHTML = "<p class='consultas-vacio'>Sin datos de rubros todavía.</p>";
    } else {
      listaRubros.innerHTML = rubros.map(r => {
        const pct = Math.round((r.cantidad / maxRubro) * 100);
        const label = etiquetaRubroCliente(r.rubro);
        return `
          <div class="dash-rubro-item">
            <div class="dash-rubro-top">
              <span>${escaparHtml(label)}</span>
              <strong>${r.cantidad}</strong>
            </div>
            <div class="dash-rubro-bar"><span style="width:${pct}%"></span></div>
          </div>
        `;
      }).join("");
    }
  }

  const lista = document.getElementById("listaSeguimientos");
  if (lista) {
    if (!data.proximos_seguimientos?.length) {
      lista.innerHTML = "<p class='consultas-vacio'>No hay seguimientos programados.</p>";
    } else {
      lista.innerHTML = data.proximos_seguimientos.map(s => `
        <div class="dash-actividad-item">
          <div>
            <strong>#${s.id} · ${s.nombre} ${s.apellido || ""}</strong>
            <small>${formatearFecha(s.fecha_seguimiento)} · Prioridad ${s.prioridad || "media"}</small>
          </div>
          ${badgeEstado(s.estado)}
        </div>
      `).join("");
    }
  }

  const listaRecientes = document.getElementById("listaConsultasRecientesDash");
  if (listaRecientes) {
    if (!data.consultas_recientes?.length) {
      listaRecientes.innerHTML = "<p class='consultas-vacio'>No hay consultas recientes.</p>";
    } else {
      listaRecientes.innerHTML = data.consultas_recientes.map(c => `
        <div class="dash-actividad-item dash-actividad-clic" onclick="verConsulta(${c.id})">
          <div>
            <strong>#${c.id} · ${c.cliente_nombre} ${c.cliente_apellido || ""}</strong>
            <small>${c.tipo_consulta} · ${c.empleado_nombre || "Sin asignar"} · ${fechaRelativa(c.creado_en)}</small>
          </div>
          ${badgeEstado(c.estado)}
        </div>
      `).join("");
    }
  }
}

async function renderDashboardOperativo(data) {
  document.getElementById("cardsDashboardEmpleado").innerHTML = `
    <div class="card card-operativo"><h2>${data.mis_consultas_activas}</h2><p>Mis consultas activas</p></div>
    <div class="card card-operativo card-destacada"><h2>${data.sin_asignar}</h2><p>Sin asignar</p></div>
    <div class="card card-operativo"><h2>${data.seguimientos_hoy}</h2><p>Seguimientos hoy</p></div>
    <div class="card card-operativo ${data.seguimientos_vencidos > 0 ? "card-alerta" : ""}"><h2>${data.seguimientos_vencidos}</h2><p>Seguimientos vencidos</p></div>
  `;

  const listaConsultas = document.getElementById("listaConsultasOperativas");
  if (!data.consultas_prioritarias?.length) {
    listaConsultas.innerHTML = "<p class='consultas-vacio'>No tenés consultas activas pendientes por ahora.</p>";
  } else {
    listaConsultas.innerHTML = data.consultas_prioritarias.map(c => `
      <article class="consulta-card consulta-card-operativa">
        <div class="consulta-card-main">
          <strong>#${c.id} · ${c.cliente_nombre} ${c.cliente_apellido || ""}</strong>
          <span class="consulta-card-meta">${c.tipo_consulta} · ${c.producto_interes || "Sin producto"}</span>
          <span class="consulta-card-meta">${c.empleado_nombre || "Sin asignar"} · Prioridad ${c.prioridad}</span>
        </div>
        <div class="consulta-card-side">
          ${badgeEstado(c.estado)}
          <button class="btn btn-secondary btn-sm" onclick="verConsulta(${c.id})">Atender</button>
        </div>
      </article>
    `).join("");
  }

  const listaSeg = document.getElementById("listaSeguimientosOperativos");
  if (!data.proximos_seguimientos?.length) {
    listaSeg.innerHTML = "<p class='consultas-vacio'>No tenés seguimientos programados.</p>";
  } else {
    listaSeg.innerHTML = data.proximos_seguimientos.map(s => `
      <div class="seguimiento-item">
        <strong>#${s.id} · ${s.nombre} ${s.apellido || ""}</strong>
        <small>${formatearFecha(s.fecha_seguimiento)} · ${badgeEstado(s.estado)} · Prioridad ${s.prioridad || "media"}</small>
      </div>
    `).join("");
  }

  const listaRecientes = document.getElementById("listaMisSeguimientosRecientes");
  const panelRecientesSeg = document.getElementById("listaSeguimientosEmpleado");
  const htmlSeguimientos = !data.seguimientos_recientes?.length
    ? "<p class='consultas-vacio'>Todavía no registraste seguimientos.</p>"
    : data.seguimientos_recientes.map(s => `
      <div class="seguimiento-item">
        <strong>#${s.consulta_id} · ${s.cliente_nombre} ${s.cliente_apellido || ""}</strong>
        <p style="font-size:13px;margin:6px 0 0;">${escaparHtml(s.nota)}</p>
        <small>${formatearFecha(s.creado_en)}${s.proximo_contacto ? " · Próximo: " + formatearFecha(s.proximo_contacto) : ""}</small>
      </div>
    `).join("");

  if (listaRecientes) listaRecientes.innerHTML = htmlSeguimientos;
  if (panelRecientesSeg) panelRecientesSeg.innerHTML = htmlSeguimientos;

  try {
    const mk = await apiGet("/marketing/oportunidades?limite=1");
    const el = document.getElementById("resumenMarketingOperativo");
    if (el) {
      el.textContent = mk.total > 0
        ? `Tenés ${mk.total} oportunidad${mk.total !== 1 ? "es" : ""} de contacto pendiente${mk.total !== 1 ? "s" : ""}. Revisalas en Marketing → Oportunidades.`
        : "No hay contactos de marketing urgentes por ahora.";
    }
  } catch {
    /* marketing opcional en dashboard operativo */
  }
}

async function cargarConsultas() {
  try {
    const params = new URLSearchParams();
    params.set("pagina", consultasPagina);
    params.set("incluir_resumen", "1");

    const filtro = document.getElementById("filtroEstadoConsulta")?.value || (esGerente ? "activas" : "operativas_30");
    const vistaAgrupada = esVistaConsultasAgrupada(filtro);

    params.set("limite", vistaAgrupada ? LIMITE_CONSULTAS_AGRUPADAS : LIMITE_TABLA);

    const rolParams = paramsConsultasPorRol(filtro);
    if (rolParams.vista) params.set("vista", rolParams.vista);
    if (rolParams.estado) params.set("estado", rolParams.estado);
    if (rolParams.dias) params.set("dias", rolParams.dias);
    if (rolParams.asignacion) params.set("asignacion", rolParams.asignacion);

    const buscar = (document.getElementById("buscarConsulta")?.value || "").trim();
    if (buscar) params.set("buscar", buscar);

    const origenCli = document.getElementById("filtroOrigenConsultaCliente")?.value || "";
    if (origenCli) params.set("origen_cliente", origenCli);

    const data = await apiGet("/consultas?" + params.toString());
    consultasMeta = {
      total: data.total,
      pagina: data.pagina,
      limite: data.limite,
      total_paginas: data.total_paginas,
      vista: data.vista,
      dias: data.dias,
      origen_cliente: data.origen_cliente || null,
      resumen: data.resumen
    };
    consultasPagina = data.pagina;

    if (vistaAgrupada) {
      document.getElementById("consultasListaAgrupada").style.display = "block";
      document.getElementById("tablaConsultasWrap").style.display = "none";
      renderConsultasAgrupadas(data.consultas || []);
    } else {
      document.getElementById("consultasListaAgrupada").style.display = "none";
      document.getElementById("tablaConsultasWrap").style.display = "block";
      renderConsultasTabla(data.consultas || []);
    }

    renderPaginacionTabla("paginacionConsultas", consultasMeta, "cambiarPaginaConsultas");
    renderResumenConsultas();
    actualizarSelectConsultas();
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

function esVistaConsultasAgrupada(filtro) {
  if (esGerente) {
    return ["activas", "activas_todas", "pendiente", "en_proceso"].includes(filtro);
  }
  return ["operativas_30", "mias", "sin_asignar", "pendiente", "en_proceso"].includes(filtro);
}

function agruparConsultasPorEstado(lista) {
  const orden = ["pendiente", "en_proceso", "finalizado", "cancelado"];
  const grupos = {};
  lista.forEach(c => {
    if (!grupos[c.estado]) grupos[c.estado] = [];
    grupos[c.estado].push(c);
  });
  return orden
    .filter(est => grupos[est]?.length)
    .map(est => ({ estado: est, items: grupos[est] }));
}

function tituloGrupoConsulta(estado) {
  const map = {
    pendiente: "Pendientes",
    en_proceso: "En proceso",
    finalizado: "Finalizadas",
    cancelado: "Canceladas"
  };
  return map[estado] || estado;
}

function renderConsultasAgrupadas(lista) {
  const cont = document.getElementById("consultasListaAgrupada");
  if (!cont) return;

  if (lista.length === 0) {
    cont.innerHTML = `<p class="consultas-vacio">No hay consultas activas recientes con esos criterios.</p>`;
    return;
  }

  const grupos = agruparConsultasPorEstado(lista);
  cont.innerHTML = grupos.map(g => `
    <div class="consultas-grupo">
      <div class="consultas-grupo-header">
        <h3>${tituloGrupoConsulta(g.estado)}</h3>
        <span>${g.items.length} en esta página · ${badgeEstado(g.estado)}</span>
      </div>
      <div class="consultas-grupo-lista">
        ${g.items.map(c => `
          <article class="consulta-card">
            <div class="consulta-card-main">
              <strong>${c.cliente_nombre} ${c.cliente_apellido || ""}</strong>
              <span class="consulta-card-meta">${c.tipo_consulta} · ${c.producto_interes || "Sin producto"}</span>
              <span class="consulta-card-meta">${c.empleado_nombre || "Sin asignar"} · Prioridad ${c.prioridad}</span>
            </div>
            <div class="consulta-card-side">
              <span class="consulta-card-fecha" title="${formatearFecha(c.creado_en)}">${fechaRelativa(c.creado_en)}</span>
              <button class="btn btn-secondary btn-sm" onclick="verConsulta(${c.id})">Ver</button>
            </div>
          </article>
        `).join("")}
      </div>
    </div>
  `).join("");
}

function renderConsultasTabla(lista) {
  const tbody = document.getElementById("tablaConsultas");
  if (lista.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;color:#64748b;padding:24px;">No hay consultas con esos filtros</td></tr>`;
    return;
  }
  tbody.innerHTML = lista.map(c => `
    <tr>
      <td>${c.id}</td>
      <td>${c.cliente_nombre} ${c.cliente_apellido || ""}</td>
      <td>${c.tipo_consulta}</td>
      <td>${c.producto_interes || c.tipo_consulta || "Sin producto"}</td>
      <td>${c.empleado_nombre || '<span style="color:#999;">Sin asignar</span>'}</td>
      <td>${badgeEstado(c.estado)}</td>
      <td>${c.prioridad}</td>
      <td>${formatearFecha(c.creado_en)}</td>
      <td>
        <button class="btn btn-secondary btn-sm" onclick="verConsulta(${c.id})">Ver</button>
      </td>
    </tr>
  `).join("");
}

function renderResumenConsultas() {
  const el = document.getElementById("resumenConsultas");
  if (!el) return;

  const r = consultasMeta.resumen;
  const filtro = document.getElementById("filtroEstadoConsulta")?.value || "activas";
  const vistaAgrupada = esVistaConsultasAgrupada(filtro);

  let texto = vistaAgrupada
    ? (esGerente
      ? "Vista resumida agrupada por estado, ordenadas de más nuevas a más antiguas. "
      : "Consultas asignadas a vos o sin asignar, agrupadas por estado. ")
    : (esGerente ? "Vista de historial en tabla. " : "Historial de tus consultas finalizadas. ");

  texto += `Mostrando ${consultasMeta.total} resultado${consultasMeta.total !== 1 ? "s" : ""}`;

  if ((filtro === "activas" || filtro === "operativas_30") && consultasMeta.dias) {
    texto += ` de los últimos ${consultasMeta.dias} días`;
  }
  texto += ".";

  const org = consultasMeta.origen_cliente;
  if (org === "mostrador") texto += " Clientes: solo mostrador.";
  else if (org === "web") texto += " Clientes: solo web.";

  if (r && (filtro === "activas" || filtro === "activas_todas") && esGerente) {
    texto += ` Total en sistema: ${r.pendiente + r.en_proceso} activas, ${r.finalizado} finalizadas.`;
  }

  el.textContent = texto;
}

function cambiarPaginaConsultas(pagina) {
  consultasPagina = pagina;
  cargarConsultas();
}

async function actualizarSelectConsultas() {
  const select = document.getElementById("segConsultaId");
  if (!select) return;

  try {
    const params = new URLSearchParams({ vista: "activas", limite: "100" });
    if (!esGerente) params.set("asignacion", "mias");
    const data = await apiGet("/consultas?" + params.toString());
    const lista = data.consultas || data;
    select.innerHTML = '<option value="">Elegí una consulta...</option>' +
      lista.map(c =>
        `<option value="${c.id}">#${c.id} - ${c.cliente_nombre} - ${c.tipo_consulta} (${c.estado})</option>`
      ).join("");
  } catch (e) {
    console.error(e);
  }
}

document.getElementById("buscarConsulta").addEventListener("input", function() {
  consultasPagina = 1;
  clearTimeout(consultasBuscarTimer);
  consultasBuscarTimer = setTimeout(() => cargarConsultas(), 350);
});

document.getElementById("filtroEstadoConsulta").addEventListener("change", function() {
  consultasPagina = 1;
  cargarConsultas();
});

document.getElementById("filtroOrigenConsultaCliente")?.addEventListener("change", function() {
  consultasPagina = 1;
  cargarConsultas();
});

async function cargarEmpleados() {
  if (!esGerente) {
    try {
      const yo = await apiGet("/empleados");
      const match = yo.find(e => e.usuario_id === usuario.id);
      miEmpleadoId = match?.id || null;
    } catch (e) {
      console.error(e);
    }
    return;
  }

  try {
    empleadosGlobal = await apiGet("/empleados");
    const select = document.getElementById("modalEmpleado");
    if (select) {
      select.innerHTML = '<option value="">Sin asignar</option>' +
        empleadosGlobal.map(e =>
          `<option value="${e.id}">${e.nombre_completo} (${e.cargo} - ${e.sucursal})</option>`
        ).join("");
    }
  } catch (e) {
    console.error(e);
  }
}

function actualizarModalAsignacion(c) {
  const bloqueAsignar = document.getElementById("bloqueAsignarEmpleado");
  const btnTomar = document.getElementById("btnTomarConsulta");
  consultaModalActual = c;

  if (esGerente) {
    if (bloqueAsignar) bloqueAsignar.style.display = "block";
    if (btnTomar) btnTomar.style.display = "none";
    return;
  }

  if (bloqueAsignar) bloqueAsignar.style.display = "none";
  if (btnTomar) {
    btnTomar.style.display = !c.empleado_id ? "inline-flex" : "none";
  }
}

async function tomarConsulta() {
  if (!consultaModalActual || !miEmpleadoId) {
    mostrarToast("No se pudo asignar la consulta", true);
    return;
  }
  try {
    await apiPut("/consultas/" + consultaModalActual.id, {
      empleado_id: miEmpleadoId,
      estado: consultaModalActual.estado === "pendiente" ? "en_proceso" : consultaModalActual.estado
    });
    mostrarToast("Consulta asignada a vos");
    cerrarModal();
    await cargarConsultas();
    await cargarDashboard();
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

async function verConsulta(id) {
  try {
    const c = await apiGet("/consultas/" + id);
    consultaActualId = id;
    document.getElementById("modalId").textContent = id;
    document.getElementById("modalEstado").value = c.estado;
    document.getElementById("modalPrioridad").value = c.prioridad || "media";
    document.getElementById("modalEmpleado").value = c.empleado_id || "";
    document.getElementById("modalDetalle").innerHTML = `
      <div><strong>Cliente</strong>${c.cliente_nombre} ${c.cliente_apellido || ""}</div>
      <div><strong>Email</strong>${c.cliente_email}</div>
      <div><strong>Teléfono</strong>${c.cliente_telefono || "—"}</div>
      <div><strong>Ciudad</strong>${c.cliente_ciudad || "—"}</div>
      <div><strong>Tipo</strong>${c.tipo_consulta}</div>
      <div><strong>Producto</strong>${c.producto_interes || "—"}</div>
      <div style="grid-column:1/-1"><strong>Mensaje</strong>${c.mensaje}</div>
      <div><strong>Empleado</strong>${c.empleado_nombre || "Sin asignar"}</div>
      <div><strong>Fecha</strong>${formatearFecha(c.creado_en)}</div>
    `;

    document.getElementById("modalHistorial").innerHTML = (c.historial || []).map(h => `
      <div class="seguimiento-item">
        ${h.estado_anterior} → <strong>${h.estado_nuevo}</strong>
        <small>${formatearFecha(h.creado_en)} | ${h.empleado_nombre || "Sistema"} | ${h.observacion || ""}</small>
      </div>
    `).join("") || "<p style='color:#64748b;font-size:13px;'>Sin historial</p>";

    document.getElementById("modalSeguimientos").innerHTML = (c.seguimientos || []).map(s => `
      <div class="seguimiento-item">
        ${s.nota}
        <small>${formatearFecha(s.creado_en)} | ${s.empleado_nombre}${s.proximo_contacto ? " | Próximo: " + formatearFecha(s.proximo_contacto) : ""}</small>
      </div>
    `).join("") || "<p style='color:#64748b;font-size:13px;'>Sin seguimientos aún</p>";

    actualizarModalAsignacion(c);
    const btnEliminar = document.getElementById("btnEliminarConsulta");
    if (btnEliminar) btnEliminar.style.display = esGerente ? "inline-flex" : "none";
    document.getElementById("modalConsulta").classList.add("open");
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

function cerrarModal() {
  document.getElementById("modalConsulta").classList.remove("open");
  consultaActualId = null;
  consultaModalActual = null;
}

async function eliminarConsulta() {
  if (!esGerente || !consultaActualId) return;
  const ok = confirm(
    "¿Eliminar esta consulta del CRM?\n\nDejará de mostrarse en listados y reportes. El cliente no se borra; los datos quedan guardados en la base (baja lógica)."
  );
  if (!ok) return;
  try {
    await apiDelete("/consultas/" + consultaActualId);
    mostrarToast("Consulta eliminada");
    cerrarModal();
    await cargarConsultas();
    await cargarDashboard();
    await actualizarSelectConsultas();
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

async function guardarCambiosModal() {
  try {
    const body = {
      estado: document.getElementById("modalEstado").value,
      prioridad: document.getElementById("modalPrioridad").value
    };

    if (esGerente) {
      const empleadoVal = document.getElementById("modalEmpleado").value;
      body.empleado_id = empleadoVal ? parseInt(empleadoVal, 10) : null;
    }

    await apiPut("/consultas/" + consultaActualId, body);
    mostrarToast("Consulta actualizada");
    cerrarModal();
    await cargarConsultas();
    await cargarDashboard();
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

async function cargarRubrosClientes() {
  const select = document.getElementById("filtroRubroCliente");
  if (!select) return;

  const valorActual = select.value;

  try {
    const rubros = await apiGet("/clientes/rubros");
    const opciones = rubros.map(r => {
      const label = etiquetaRubroCliente(r.rubro);
      return `<option value="${r.rubro}">${label} (${r.cantidad})</option>`;
    });

    select.innerHTML = '<option value="">Todos los rubros</option>' + opciones.join("");
    if (valorActual && [...select.options].some(o => o.value === valorActual)) {
      select.value = valorActual;
    }
  } catch (e) {
    console.error(e);
  }
}

function etiquetaRubroCliente(rubro) {
  if (!rubro || rubro === "sin_rubro") return RUBROS_CLIENTE_LABEL.sin_rubro;
  return RUBROS_CLIENTE_LABEL[rubro] || formatearRubro(rubro);
}

function esVistaRapidaClientes() {
  const periodo = document.getElementById("filtroPeriodoCliente")?.value || "inicio";
  const rubro = document.getElementById("filtroRubroCliente")?.value || "";
  const origen = document.getElementById("filtroOrigenCliente")?.value || "";
  const buscar = (document.getElementById("buscarCliente")?.value || "").trim();
  return periodo === "inicio" && !buscar && !rubro && !origen;
}

async function cargarClientes() {
  try {
    const params = new URLSearchParams();
    params.set("pagina", clientesPagina);

    const rubro = document.getElementById("filtroRubroCliente")?.value || "";
    const origenAlta = document.getElementById("filtroOrigenCliente")?.value || "";
    const periodo = document.getElementById("filtroPeriodoCliente")?.value || "inicio";
    const buscar = (document.getElementById("buscarCliente")?.value || "").trim();
    const vistaRapida = esVistaRapidaClientes();

    if (rubro) params.set("rubro", rubro);
    if (origenAlta) params.set("origen_alta", origenAlta);
    if (buscar) params.set("buscar", buscar);

    if (vistaRapida) {
      params.set("limite", String(LIMITE_CLIENTES_INICIO));
    } else {
      params.set("limite", String(LIMITE_CLIENTES_LISTA));
      if (periodo !== "0") params.set("dias", periodo);
    }

    const data = await apiGet("/clientes?" + params.toString());
    clientesMeta = {
      total: data.total,
      pagina: data.pagina,
      limite: data.limite,
      total_paginas: data.total_paginas,
      rubro: data.rubro,
      dias: data.dias,
      origen_alta: data.origen_alta || null
    };
    clientesPagina = data.pagina;

    renderClientesLista(data.clientes || []);
    renderPaginacionClientes();
    renderResumenClientes();
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

function textoRegistroCliente(c) {
  if (!c || !c.origen_alta) return "";
  if (c.origen_alta === "mostrador") {
    const nom = `${c.registrado_por_nombre || ""} ${c.registrado_por_apellido || ""}`.trim();
    return nom ? `Cargado en mostrador por ${nom}` : "Alta en mostrador";
  }
  const labels = {
    web_registro: "Registro en el sitio web",
    web_contacto: "Consulta / contacto web",
    web_proximamente: "Página Próximamente («Avisame cuando llegue»)"
  };
  return labels[c.origen_alta] || "";
}

function renderClientesLista(lista) {
  const cont = document.getElementById("clientesLista");
  if (!cont) return;

  if (lista.length === 0) {
    cont.innerHTML = `<p class="consultas-vacio">No hay clientes con esos criterios.</p>`;
    return;
  }

  cont.innerHTML = lista.map(c => {
    const origenTxt = textoRegistroCliente(c);
    const origenLine = origenTxt
      ? `<span class="consulta-card-meta cliente-origen-line"><i class="fa fa-info-circle" aria-hidden="true"></i> ${origenTxt}</span>`
      : "";
    return `
    <article class="consulta-card">
      <div class="consulta-card-main">
        <strong>${c.nombre} ${c.apellido || ""}</strong>
        <span class="consulta-card-meta">${c.email || "Sin email"} · ${c.telefono || "Sin teléfono"} · ${c.ciudad || "Sin ciudad"}</span>
        ${origenLine}
        <span class="consulta-card-meta">
          ${etiquetaRubroCliente(c.rubro || "sin_rubro")}
          · ${c.telefono || "Sin teléfono"}
          · ${c.total_consultas || 0} consulta${(c.total_consultas || 0) !== 1 ? "s" : ""}
          · ${c.total_presupuestos || 0} presupuesto${(c.total_presupuestos || 0) !== 1 ? "s" : ""}
          ${c.cuenta_corriente ? " · Cta. cte." : ""}
        </span>
      </div>
      <div class="consulta-card-side">
        <span class="consulta-card-fecha" title="${formatearFecha(c.creado_en)}">${fechaRelativa(c.creado_en)}</span>
        <div class="consulta-card-acciones">
          <button class="btn btn-primary btn-sm" onclick="verPresupuestos(${c.id})">
            <i class="fa fa-file-pdf"></i> Presupuestos${c.total_presupuestos > 0 ? ` (${c.total_presupuestos})` : ""}
          </button>
          <button class="btn btn-secondary btn-sm" onclick="editarCliente(${c.id})">Editar</button>
          ${esGerente ? `<button class="btn btn-danger btn-sm" onclick="desactivarCliente(${c.id})">Desactivar</button>` : ""}
        </div>
      </div>
    </article>
  `;
  }).join("");
}

function renderPaginacionClientes() {
  const el = document.getElementById("paginacionClientes");
  if (!el) return;

  if (esVistaRapidaClientes()) {
    el.innerHTML = clientesMeta.total > LIMITE_CLIENTES_INICIO
      ? `<small>Vista rápida: ${LIMITE_CLIENTES_INICIO} de ${clientesMeta.total} recientes. Elegí un rubro o cambiá el período para ver más.</small>`
      : "";
    return;
  }

  renderPaginacionTabla("paginacionClientes", clientesMeta, "cambiarPaginaClientes");
}

function renderResumenClientes() {
  const el = document.getElementById("resumenClientes");
  if (!el) return;

  const rubro = document.getElementById("filtroRubroCliente")?.value || "";
  const origen = document.getElementById("filtroOrigenCliente")?.value || "";
  const periodo = document.getElementById("filtroPeriodoCliente")?.value || "inicio";
  const buscar = (document.getElementById("buscarCliente")?.value || "").trim();
  const vistaRapida = esVistaRapidaClientes();

  let texto = vistaRapida
    ? `Vista rápida: los ${Math.min(LIMITE_CLIENTES_INICIO, clientesMeta.total)} clientes más recientes`
    : `Mostrando ${clientesMeta.total} cliente${clientesMeta.total !== 1 ? "s" : ""}`;

  if (rubro) texto += ` · Rubro: ${etiquetaRubroCliente(rubro)}`;
  if (origen === "mostrador") texto += " · Origen: mostrador";
  else if (origen === "web") texto += " · Origen: web";
  if (buscar) texto += ` · Búsqueda: “${buscar}”`;
  if (!vistaRapida && periodo === "0") texto += " · Todo el historial";
  else if (!vistaRapida && periodo !== "0") texto += ` · Últimos ${periodo} días`;
  texto += " · Orden: más nuevos primero.";

  el.textContent = texto;
}

function cambiarPaginaClientes(pagina) {
  clientesPagina = pagina;
  cargarClientes();
}

function formatearRubro(r) {
  if (!r) return "—";
  return r.replace(/_/g, " ");
}

async function editarCliente(id) {
  try {
    const c = await apiGet("/clientes/" + id);
    document.getElementById("editClienteId").value = c.id;
    document.getElementById("editNombre").value = c.nombre || "";
    document.getElementById("editApellido").value = c.apellido || "";
    document.getElementById("editEmail").value = c.email || "";
    document.getElementById("editTelefono").value = c.telefono || "";
    document.getElementById("editCiudad").value = c.ciudad || "";
    document.getElementById("editEmpresa").value = c.empresa || "";
    document.getElementById("editTipoCliente").value = c.tipo_cliente || "particular";
    document.getElementById("editRubro").value = c.rubro || "";
    document.getElementById("editNacimiento").value = c.fecha_nacimiento
      ? c.fecha_nacimiento.split("T")[0] : "";
    document.getElementById("editCuentaCorriente").value = c.cuenta_corriente ? "1" : "0";
    document.getElementById("editNotas").value = c.notas_comerciales || "";
    const origenEl = document.getElementById("editClienteOrigenAlta");
    const origenTxt = textoRegistroCliente(c);
    if (origenEl) {
      if (origenTxt) {
        let aviso = origenTxt;
        if (c.origen_alta === "web_proximamente") {
          aviso += " · El formulario no pide email; el contacto es por teléfono.";
        }
        origenEl.textContent = aviso;
        origenEl.hidden = false;
      } else {
        origenEl.textContent = "";
        origenEl.hidden = true;
      }
    }
    sincronizarRequeridosClienteMostrador();
    document.getElementById("modalCliente").classList.add("open");
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

function cerrarModalCliente() {
  document.getElementById("modalCliente").classList.remove("open");
}

let pendingClienteParaConsulta = false;
let buscarClienteConsultaTimer = null;
let tiposConsultaMostrador = null;

/** Teléfono obligatorio / email opcional (corrige HTML viejo en caché del navegador). */
function sincronizarRequeridosClienteMostrador() {
  [
    { id: "altaTelefono", label: "Teléfono *", required: true },
    { id: "altaEmail", label: "Email", required: false, placeholder: "Opcional" },
    { id: "editTelefono", label: "Teléfono *", required: true },
    { id: "editEmail", label: "Email", required: false, placeholder: "Opcional" }
  ].forEach(({ id, label, required, placeholder }) => {
    const input = document.getElementById(id);
    if (!input) return;
    input.required = required;
    if (placeholder != null) input.placeholder = placeholder;
    const lbl = input.closest(".form-grupo")?.querySelector("label");
    if (lbl) lbl.textContent = label;
  });
}

function abrirAltaClienteMostrador() {
  sincronizarRequeridosClienteMostrador();
  document.getElementById("formAltaClienteMostrador")?.reset();
  document.getElementById("modalAltaCliente")?.classList.add("open");
}

function abrirAltaClienteDesdeConsulta() {
  pendingClienteParaConsulta = true;
  cerrarModalNuevaConsulta();
  abrirAltaClienteMostrador();
}

function cerrarModalAltaCliente() {
  document.getElementById("modalAltaCliente")?.classList.remove("open");
  pendingClienteParaConsulta = false;
}

async function guardarAltaClienteMostrador(e) {
  e.preventDefault();
  try {
    const data = await apiPost("/clientes", {
      nombre: document.getElementById("altaNombre").value,
      apellido: document.getElementById("altaApellido").value,
      email: document.getElementById("altaEmail").value,
      telefono: document.getElementById("altaTelefono").value,
      ciudad: document.getElementById("altaCiudad").value,
      empresa: document.getElementById("altaEmpresa").value,
      tipo_cliente: document.getElementById("altaTipoCliente").value,
      rubro: document.getElementById("altaRubro").value || null,
      fecha_nacimiento: document.getElementById("altaNacimiento").value || null,
      cuenta_corriente: document.getElementById("altaCuentaCorriente").value === "1",
      notas_comerciales: document.getElementById("altaNotas").value
    });
    const volverAConsulta = pendingClienteParaConsulta && data.id;
    const nomGuardado = document.getElementById("altaNombre").value;
    const emGuardado = document.getElementById("altaEmail").value;
    mostrarToast(data.mensaje || (data.creado ? "Cliente dado de alta" : "Cliente actualizado"));
    cerrarModalAltaCliente();
    await cargarRubrosClientes();
    await cargarClientes();
    if (volverAConsulta) {
      await abrirNuevaConsultaMostrador();
      seleccionarClienteNuevaConsulta(data.id, nomGuardado, emGuardado);
    }
  } catch (err) {
    mostrarToast(err.message, true);
  }
}

function cerrarModalNuevaConsulta() {
  document.getElementById("modalNuevaConsulta")?.classList.remove("open");
}

async function cargarTiposConsultaMostrador() {
  if (tiposConsultaMostrador) return tiposConsultaMostrador;
  tiposConsultaMostrador = await apiGet("/consultas/tipos/lista");
  const sel = document.getElementById("nuevaConsultaTipo");
  if (sel) {
    sel.innerHTML = tiposConsultaMostrador
      .map((t) => `<option value="${t.id}">${t.nombre}</option>`)
      .join("");
  }
  return tiposConsultaMostrador;
}

async function abrirNuevaConsultaMostrador() {
  document.getElementById("formNuevaConsultaMostrador")?.reset();
  document.getElementById("nuevaConsultaClienteId").value = "";
  document.getElementById("nuevaConsultaClienteElegido").textContent = "";
  document.getElementById("resultadosClienteNuevaConsulta").innerHTML = "";
  await cargarTiposConsultaMostrador();
  document.getElementById("modalNuevaConsulta")?.classList.add("open");
}

function seleccionarClienteNuevaConsulta(id, nombre, email) {
  document.getElementById("nuevaConsultaClienteId").value = String(id);
  document.getElementById("nuevaConsultaClienteElegido").textContent =
    `Cliente seleccionado: ${nombre}${email ? " · " + email : ""}`;
  document.getElementById("resultadosClienteNuevaConsulta").innerHTML = "";
  document.getElementById("buscarClienteNuevaConsulta").value = "";
}

async function buscarClientesParaNuevaConsulta() {
  const q = (document.getElementById("buscarClienteNuevaConsulta")?.value || "").trim();
  const cont = document.getElementById("resultadosClienteNuevaConsulta");
  if (!cont) return;
  if (q.length < 2) {
    cont.innerHTML = "";
    return;
  }
  try {
    const params = new URLSearchParams({ buscar: q, limite: 10, pagina: 1 });
    const data = await apiGet("/clientes?" + params.toString());
    const lista = data.clientes || data;
    if (!lista.length) {
      cont.innerHTML = `<p class="consultas-vacio">Sin resultados. Usá «Cliente nuevo».</p>`;
      return;
    }
    cont.innerHTML = lista
      .map(
        (c) =>
          `<button type="button" class="cliente-busqueda-item" data-id="${c.id}" data-nombre="${escAttrCatalogo(c.nombre)}" data-email="${escAttrCatalogo(c.email)}">
            <strong>${escHtmlCatalogo(c.nombre)} ${escHtmlCatalogo(c.apellido || "")}</strong>
            <span>${escHtmlCatalogo(c.email)} · ${escHtmlCatalogo(c.telefono || "—")}</span>
          </button>`
      )
      .join("");
    cont.querySelectorAll(".cliente-busqueda-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        seleccionarClienteNuevaConsulta(btn.dataset.id, btn.dataset.nombre, btn.dataset.email);
      });
    });
  } catch (err) {
    mostrarToast(err.message, true);
  }
}

async function guardarNuevaConsultaMostrador(e) {
  e.preventDefault();
  const clienteId = document.getElementById("nuevaConsultaClienteId").value;
  if (!clienteId) {
    mostrarToast("Elegí un cliente de la búsqueda o cargá uno nuevo.", true);
    return;
  }
  try {
    const res = await apiPost("/consultas", {
      cliente_id: parseInt(clienteId, 10),
      tipo_consulta_id: parseInt(document.getElementById("nuevaConsultaTipo").value, 10),
      producto_interes: document.getElementById("nuevaConsultaProducto").value.trim() || null,
      mensaje: document.getElementById("nuevaConsultaMensaje").value,
      prioridad: document.getElementById("nuevaConsultaPrioridad").value
    });
    mostrarToast(res.mensaje || "Consulta registrada");
    cerrarModalNuevaConsulta();
    await cargarConsultas();
    await cargarDashboard();
  } catch (err) {
    mostrarToast(err.message, true);
  }
}

async function guardarCliente(e) {
  e.preventDefault();
  const id = document.getElementById("editClienteId").value;
  try {
    await apiPut("/clientes/" + id, {
      nombre: document.getElementById("editNombre").value,
      apellido: document.getElementById("editApellido").value,
      email: document.getElementById("editEmail").value,
      telefono: document.getElementById("editTelefono").value,
      ciudad: document.getElementById("editCiudad").value,
      empresa: document.getElementById("editEmpresa").value,
      tipo_cliente: document.getElementById("editTipoCliente").value,
      rubro: document.getElementById("editRubro").value || null,
      fecha_nacimiento: document.getElementById("editNacimiento").value || null,
      cuenta_corriente: document.getElementById("editCuentaCorriente").value === "1",
      notas_comerciales: document.getElementById("editNotas").value
    });
    mostrarToast("Perfil del cliente actualizado");
    cerrarModalCliente();
    await cargarRubrosClientes();
    await cargarClientes();
    await cargarMarketing();
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

let presupuestoClienteId = null;
let presupuestosPagina = 1;
let presupuestosMeta = { total: 0, pagina: 1, total_paginas: 1 };
let presupuestosFiltros = { numero: "", buscar: "", dias: 30, empleado_id: "" };
let presupuestoBusquedaGlobalPagina = 1;
let presupuestosBuscarTimer = null;

function paramsPresupuestosCliente() {
  const p = new URLSearchParams();
  p.set("pagina", presupuestosPagina);
  p.set("limite", "15");
  if (presupuestosFiltros.numero) p.set("numero", presupuestosFiltros.numero);
  if (presupuestosFiltros.buscar) p.set("buscar", presupuestosFiltros.buscar);
  if (presupuestosFiltros.dias > 0) p.set("dias", presupuestosFiltros.dias);
  if (presupuestosFiltros.empleado_id) p.set("empleado_id", presupuestosFiltros.empleado_id);
  return p.toString();
}

async function cargarSelectEmpleadosPresupuesto() {
  try {
    const empleados = empleadosGlobal.length
      ? empleadosGlobal
      : await apiGet("/empleados");
    if (!empleadosGlobal.length) empleadosGlobal = empleados;

    const opts = empleados.map(e =>
      `<option value="${e.id}">${escaparHtml(e.nombre_completo)} — ${escaparHtml(e.cargo || "Empleado")}</option>`
    ).join("");

    const selectUpload = document.getElementById("presupuestoEmpleado");
    if (selectUpload) {
      selectUpload.innerHTML = '<option value="">Seleccionar empleado...</option>' + opts;
      if (miEmpleadoId) selectUpload.value = String(miEmpleadoId);
    }

    const selectFiltro = document.getElementById("filtroEmpleadoPresupuesto");
    if (selectFiltro) {
      selectFiltro.innerHTML = '<option value="">Todos los empleados</option>' + opts;
    }
  } catch (e) {
    console.error(e);
  }
}

function etiquetaEmpleadoPresupuesto(p) {
  if (!p.empleado_nombre || p.empleado_nombre.trim() === "") {
    return '<span class="presupuesto-empleado-badge presupuesto-empleado-sin">Sin registrar empleado</span>';
  }
  const cargo = p.empleado_cargo ? ` · ${escaparHtml(p.empleado_cargo)}` : "";
  return `<span class="presupuesto-empleado-badge"><i class="fa fa-user-tie"></i> Elaborado por: <strong>${escaparHtml(p.empleado_nombre.trim())}</strong>${cargo}</span>`;
}

function urlPresupuestoPdf(ruta) {
  const base = API_URL || "";
  return base + ruta;
}

async function verPresupuestos(clienteId) {
  presupuestoClienteId = clienteId;
  presupuestosPagina = 1;
  presupuestosFiltros = { numero: "", buscar: "", dias: 30, empleado_id: "" };
  document.getElementById("presupuestoClienteId").value = clienteId;
  document.getElementById("formSubirPresupuesto").reset();
  document.getElementById("presupuestoClienteId").value = clienteId;
  document.getElementById("filtroNumeroPresupuesto").value = "";
  document.getElementById("filtroTextoPresupuesto").value = "";
  document.getElementById("filtroPeriodoPresupuesto").value = "30";
  document.getElementById("filtroEmpleadoPresupuesto").value = "";
  document.getElementById("modalPresupuestos").classList.add("open");
  await cargarSelectEmpleadosPresupuesto();
  if (miEmpleadoId) {
    document.getElementById("presupuestoEmpleado").value = String(miEmpleadoId);
  }
  await cargarPresupuestosCliente();
}

function cerrarModalPresupuestos() {
  document.getElementById("modalPresupuestos").classList.remove("open");
  presupuestoClienteId = null;
}

async function cargarPresupuestosCliente() {
  if (!presupuestoClienteId) return;
  const lista = document.getElementById("listaPresupuestos");
  lista.innerHTML = "<p class='consultas-vacio'>Cargando presupuestos...</p>";

  try {
    const data = await apiGet(
      `/presupuestos/cliente/${presupuestoClienteId}?${paramsPresupuestosCliente()}`
    );

    const hayFiltros = presupuestosFiltros.numero || presupuestosFiltros.buscar || presupuestosFiltros.dias > 0;
    document.getElementById("tituloModalPresupuestos").textContent =
      `Presupuestos — ${data.cliente.nombre} ${data.cliente.apellido || ""}`.trim();
    document.getElementById("subtituloModalPresupuestos").textContent =
      hayFiltros
        ? `${data.total} resultado${data.total !== 1 ? "s" : ""} con el filtro aplicado`
        : `${data.cliente.email} · ${data.total} PDF${data.total !== 1 ? "s" : ""} registrado${data.total !== 1 ? "s" : ""}`;
    document.getElementById("presupuestosContador").textContent =
      data.total ? `${data.total} en total` : "Sin presupuestos todavía";

    presupuestosMeta = {
      total: data.total,
      pagina: data.pagina,
      limite: data.limite,
      total_paginas: data.total_paginas
    };

    if (!data.presupuestos.length) {
      lista.innerHTML = "<p class='consultas-vacio'>Todavía no hay presupuestos cargados para este cliente.</p>";
    } else {
      lista.innerHTML = data.presupuestos.map(p => renderPresupuestoItem(p, false)).join("");
    }

    renderPaginacionTabla("paginacionPresupuestos", presupuestosMeta, "cambiarPaginaPresupuestos");
  } catch (e) {
    lista.innerHTML = `<p class='consultas-vacio'>${escaparHtml(e.message)}</p>`;
  }
}

function cambiarPaginaPresupuestos(pagina) {
  presupuestosPagina = pagina;
  cargarPresupuestosCliente();
}

async function subirPresupuesto(e) {
  e.preventDefault();
  const archivo = document.getElementById("presupuestoArchivo").files[0];
  if (!archivo) {
    mostrarToast("Seleccioná un archivo PDF", true);
    return;
  }

  const maxMb = 150;
  if (archivo.size > maxMb * 1024 * 1024) {
    mostrarToast(
      `El PDF pesa ${(archivo.size / 1024 / 1024).toFixed(1)} MB. Máximo ${maxMb} MB. Comprimilo o sacale imágenes pesadas.`,
      true
    );
    return;
  }

  const fd = new FormData();
  fd.append("cliente_id", presupuestoClienteId);
  fd.append("pdf", archivo);
  fd.append("titulo", document.getElementById("presupuestoTitulo").value.trim());
  fd.append("numero", document.getElementById("presupuestoNumero").value.trim());
  fd.append("notas", document.getElementById("presupuestoNotas").value.trim());
  fd.append("empleado_id", document.getElementById("presupuestoEmpleado").value);

  const btn = document.getElementById("btnSubirPresupuesto");
  btn.disabled = true;
  btn.textContent = "Subiendo...";

  try {
    await apiSubirPresupuesto(fd);
    mostrarToast("Presupuesto PDF cargado correctamente");
    document.getElementById("formSubirPresupuesto").reset();
    document.getElementById("presupuestoClienteId").value = presupuestoClienteId;
    presupuestosPagina = 1;
    await cargarPresupuestosCliente();
    await cargarClientes();
  } catch (err) {
    mostrarToast(err.message, true);
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="fa fa-upload"></i> Cargar presupuesto PDF';
  }
}

async function eliminarPresupuesto(id) {
  if (!confirm("¿Eliminar este presupuesto del historial del cliente?")) return;
  try {
    await apiDelete("/presupuestos/" + id);
    mostrarToast("Presupuesto eliminado");
    await cargarPresupuestosCliente();
    await cargarClientes();
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

function renderPresupuestoItem(p, mostrarCliente) {
  return `
    <article class="presupuesto-item">
      <div class="presupuesto-icono"><i class="fa fa-file-pdf"></i></div>
      <div class="presupuesto-info">
        <strong>${escaparHtml(p.titulo)}</strong>
        ${p.numero ? `<span class="presupuesto-numero">N° ${escaparHtml(p.numero)}</span>` : ""}
        ${etiquetaEmpleadoPresupuesto(p)}
        ${mostrarCliente ? `<div class="presupuesto-cliente-link"><strong>${escaparHtml(p.cliente_nombre)} ${escaparHtml(p.cliente_apellido || "")}</strong> · ${escaparHtml(p.cliente_email || "")}</div>` : ""}
        <small>
          ${escaparHtml(p.nombre_archivo)}
          · ${formatearFecha(p.creado_en)}
          ${p.tamano_bytes ? ` · ${Math.round(p.tamano_bytes / 1024)} KB` : ""}
        </small>
        ${p.notas ? `<p class="presupuesto-notas">${escaparHtml(p.notas)}</p>` : ""}
      </div>
      <div class="presupuesto-acciones">
        <a class="btn btn-primary btn-sm" href="${urlPresupuestoPdf(p.url)}" target="_blank" rel="noopener">
          <i class="fa fa-eye"></i> Ver PDF
        </a>
        ${mostrarCliente ? `<button type="button" class="btn btn-secondary btn-sm" onclick="verPresupuestos(${p.cliente_id})">Ver cliente</button>` : ""}
        <button type="button" class="btn btn-danger btn-sm" onclick="eliminarPresupuesto(${p.id})">
          <i class="fa fa-trash"></i>
        </button>
      </div>
    </article>
  `;
}

async function buscarPresupuestoGlobal(pagina) {
  const numero = (document.getElementById("buscarPresupuestoGlobal")?.value || "").trim();
  const cont = document.getElementById("resultadosPresupuestoGlobal");
  if (!cont) return;

  if (!numero) {
    cont.style.display = "none";
    cont.innerHTML = "";
    return;
  }

  presupuestoBusquedaGlobalPagina = pagina || 1;
  cont.style.display = "block";
  cont.innerHTML = "<p class='consultas-vacio'>Buscando presupuesto...</p>";

  try {
    const data = await apiGet(
      `/presupuestos/buscar?numero=${encodeURIComponent(numero)}&pagina=${presupuestoBusquedaGlobalPagina}&limite=10`
    );

    if (!data.presupuestos.length) {
      cont.innerHTML = `<p class='consultas-vacio'>No se encontró ningún presupuesto con N° “${escaparHtml(numero)}”.</p>`;
      return;
    }

    cont.innerHTML = `
      <div class="presupuestos-busqueda-header">
        <h3>Resultados por N° de presupuesto</h3>
        <small>${data.total} encontrado${data.total !== 1 ? "s" : ""}</small>
      </div>
      <div class="presupuestos-lista">
        ${data.presupuestos.map(p => renderPresupuestoItem(p, true)).join("")}
      </div>
      <div id="resultadosPresupuestoGlobalPag" class="marketing-paginacion"></div>
    `;

    if (data.total_paginas > 1) {
      renderPaginacionTabla("resultadosPresupuestoGlobalPag", {
        total: data.total,
        pagina: data.pagina,
        limite: data.limite,
        total_paginas: data.total_paginas
      }, "buscarPresupuestoGlobalPagina");
    } else {
      document.getElementById("resultadosPresupuestoGlobalPag").innerHTML = "";
    }
  } catch (e) {
    cont.innerHTML = `<p class='consultas-vacio'>${escaparHtml(e.message)}</p>`;
  }
}

function buscarPresupuestoGlobalPagina(pagina) {
  buscarPresupuestoGlobal(pagina);
}

function aplicarFiltrosPresupuestosCliente() {
  presupuestosFiltros.numero = (document.getElementById("filtroNumeroPresupuesto")?.value || "").trim();
  presupuestosFiltros.buscar = (document.getElementById("filtroTextoPresupuesto")?.value || "").trim();
  presupuestosFiltros.dias = parseInt(document.getElementById("filtroPeriodoPresupuesto")?.value || "0", 10);
  presupuestosFiltros.empleado_id = document.getElementById("filtroEmpleadoPresupuesto")?.value || "";
  presupuestosPagina = 1;
  cargarPresupuestosCliente();
}

let marketingFiltros = { buscar: "", categoria: "todos", rubro: "", pagina: 1, limite: 15 };
let marketingClientes = [];
let marketingItemSeleccionado = {};
let marketingBuscarTimer = null;
let diasEspecialesGlobal = [];

const MESES_ES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
];

const DIAS_SEMANA_ES = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sa", "Do"];

const COLORES_RUBRO_CALENDARIO = {
  arquitecto: "#1565c0",
  ingeniero: "#ef6c00",
  electricista: "#f9a825",
  diseñador_interiores: "#7b1fa2",
  constructor: "#546e7a",
  municipalidad: "#00838f",
  empresa_industrial: "#455a64",
  comercio: "#6d4c41",
  cliente_mostrador: "#c62828",
  disenador_inmobiliario: "#5c6bc0",
  particular: "#78909c",
  otro: "#9e9e9e",
  general: "#c62828"
};

function actualizarFechaHeader() {
  const el = document.getElementById("fechaActualCRM");
  if (!el) return;
  const ahora = new Date();
  const texto = ahora.toLocaleDateString("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "America/Argentina/Buenos_Aires"
  });
  el.innerHTML = `<i class="fa fa-calendar-day"></i>${texto}`;
}

function colorRubroCalendario(rubro) {
  return COLORES_RUBRO_CALENDARIO[rubro] || COLORES_RUBRO_CALENDARIO.general;
}

function etiquetaRubroCalendario(rubro) {
  if (!rubro) return "Todos los clientes";
  return rubro.replace(/_/g, " ");
}

function diasEspecialesEnMes(dias, mes) {
  const map = {};
  dias.forEach(d => {
    if (d.mes === mes) map[d.dia] = d;
  });
  return map;
}

function renderCalendarioAnual(dias) {
  const anio = new Date().getFullYear();
  const hoy = new Date();
  const mesHoy = hoy.getMonth() + 1;
  const diaHoy = hoy.getDate();

  document.getElementById("anioCalendarioComercial").textContent = anio;

  const rubrosUsados = new Set();
  dias.forEach(d => rubrosUsados.add(d.rubro_objetivo || "general"));

  document.getElementById("leyendaCalendario").innerHTML = [
    ...Array.from(rubrosUsados).map(r => {
      const key = r || "general";
      return `<span class="calendario-leyenda-item">
        <span class="calendario-leyenda-color" style="background:${colorRubroCalendario(key === "general" ? null : key)}"></span>
        ${key === "general" ? "General" : etiquetaRubroCalendario(key)}
      </span>`;
    }),
    `<span class="calendario-leyenda-item">
      <span class="calendario-leyenda-color" style="background:#fff;border:2px solid #2e7d32;"></span>
      1° del mes (cuenta corriente)
    </span>`,
    `<span class="calendario-leyenda-item">
      <span class="calendario-leyenda-color" style="background:#fff;border:2px solid #c62828;"></span>
      Hoy
    </span>`
  ].join("");

  document.getElementById("gridCalendarioAnual").innerHTML = MESES_ES.map((nombreMes, idx) => {
    const mes = idx + 1;
    const especiales = diasEspecialesEnMes(dias, mes);
    const primerDia = new Date(anio, idx, 1);
    const offset = (primerDia.getDay() + 6) % 7;
    const totalDias = new Date(anio, mes, 0).getDate();

    let celdas = DIAS_SEMANA_ES.map(d => `<span>${d}</span>`).join("");
    celdas = `<div class="calendario-dias-semana">${celdas}</div><div class="calendario-celdas">`;

    for (let i = 0; i < offset; i++) {
      celdas += `<div class="calendario-dia vacio"></div>`;
    }

    for (let dia = 1; dia <= totalDias; dia++) {
      const esHoy = mes === mesHoy && dia === diaHoy;
      const especial = especiales[dia];
      const esCtaCte = dia === 1;
      let clases = "calendario-dia";
      let estilo = "";
      let title = "";

      if (especial) {
        clases += " especial";
        estilo = `background:${colorRubroCalendario(especial.rubro_objetivo)};`;
        title = `${especial.nombre} — ${etiquetaRubroCalendario(especial.rubro_objetivo)}`;
      }
      if (esCtaCte) {
        clases += " cta-cte";
        title = title ? title + " | Recordatorio cuenta corriente" : "Recordatorio mensual cuenta corriente";
      }
      if (esHoy) clases += " hoy";

      celdas += `<div class="${clases}" style="${estilo}" title="${(title || "").replace(/"/g, "&quot;")}">${dia}</div>`;
    }

    celdas += "</div>";

    return `<div class="calendario-mes"><h4>${nombreMes}</h4>${celdas}</div>`;
  }).join("");
}

function renderProximosDiasEspeciales(dias) {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const anio = hoy.getFullYear();

  const proximos = dias.map(d => {
    let fecha = new Date(anio, d.mes - 1, d.dia);
    if (fecha < hoy) fecha = new Date(anio + 1, d.mes - 1, d.dia);
    const diff = Math.round((fecha - hoy) / (1000 * 60 * 60 * 24));
    return { ...d, fecha, diff };
  }).sort((a, b) => a.diff - b.diff).slice(0, 6);

  const el = document.getElementById("proximosDiasEspeciales");
  if (!el) return;

  if (proximos.length === 0) {
    el.innerHTML = "";
    return;
  }

  el.innerHTML = proximos.map(d => {
    const fechaTxt = d.fecha.toLocaleDateString("es-AR", { day: "numeric", month: "long" });
    const cuando = d.diff === 0 ? "¡Hoy!" : d.diff === 1 ? "Mañana" : `En ${d.diff} días`;
    return `<div class="proximo-dia-chip${d.diff === 0 ? " hoy" : ""}">
      <strong>${escaparHtml(d.nombre)}</strong>
      <small>${fechaTxt} · ${cuando} · ${escaparHtml(etiquetaRubroCalendario(d.rubro_objetivo))}</small>
    </div>`;
  }).join("");
}

function fechaClaveDia() {
  return new Date().toISOString().split("T")[0];
}

function claveModalMarketingSesion() {
  const uid = usuario?.id != null ? usuario.id : "0";
  return `crm_modal_mkt_visto_u${uid}`;
}

function claveModalCampanasSesion() {
  const uid = usuario?.id != null ? usuario.id : "0";
  return `crm_modal_campanas_visto_u${uid}`;
}

function avisoMarketingVisible(data) {
  return !!(data?.hay_aviso || data?.hay_aviso_campanas);
}

function mostrarModalCampanasActivas(data) {
  const modal = document.getElementById("modalCampanasActivas");
  const lista = document.getElementById("modalCampanasActivasLista");
  if (!modal || !lista) return;
  const camps = data?.campanas_aviso || [];
  if (!camps.length) return;

  lista.innerHTML = camps
    .map((c) => {
      const rubro = c.rubro_objetivo
        ? String(c.rubro_objetivo).replace(/_/g, " ")
        : "Todos los rubros";
      return `<article class="modal-campana-card">
        <span class="modal-campana-ico"><i class="fa fa-bullhorn" aria-hidden="true"></i></span>
        <div>
          <h3>${escaparHtml(c.titulo)}</h3>
          <p>${escaparHtml(rubro)} · <strong>${c.pendientes}</strong> cliente${c.pendientes !== 1 ? "s" : ""} sin enviar</p>
        </div>
      </article>`;
    })
    .join("");

  modal.classList.add("open");
}

function cerrarModalCampanasActivas() {
  document.getElementById("modalCampanasActivas")?.classList.remove("open");
  sessionStorage.setItem(claveModalCampanasSesion(), "1");
  if (!avisoMarketingDia) return;
  const mktVisto = sessionStorage.getItem(claveModalMarketingSesion()) === "1";
  const hayAuto = (avisoMarketingDia.pendientes_automaticos || 0) > 0;
  if (hayAuto && !mktVisto && !modalMarketingMostradoEnEstaPagina) {
    mostrarModalMarketingDelDia(avisoMarketingDia);
    modalMarketingMostradoEnEstaPagina = true;
    return;
  }
  if (avisoMarketingVisible(avisoMarketingDia)) ubicarHubMarketingSegunSeccion();
}

window.cerrarModalCampanasActivas = cerrarModalCampanasActivas;

function planificarModalesMarketingEntrada(data) {
  const hayCamp = (data?.campanas_aviso?.length || 0) > 0;
  const campVisto = sessionStorage.getItem(claveModalCampanasSesion()) === "1";
  const mktVisto = sessionStorage.getItem(claveModalMarketingSesion()) === "1";
  const hayAuto = (data?.pendientes_automaticos || 0) > 0;

  if (hayCamp && !campVisto) {
    mostrarModalCampanasActivas(data);
    return;
  }
  if (data?.hay_aviso && hayAuto && !mktVisto && !modalMarketingMostradoEnEstaPagina) {
    mostrarModalMarketingDelDia(data);
    modalMarketingMostradoEnEstaPagina = true;
    return;
  }
  if (data?.hay_aviso && !hayAuto && data?.pendientes_campana > 0 && !mktVisto && !modalMarketingMostradoEnEstaPagina) {
    mostrarModalMarketingDelDia(data);
    modalMarketingMostradoEnEstaPagina = true;
  }
}

function reabrirModalMarketingDelDia() {
  sessionStorage.removeItem(claveModalMarketingSesion());
  modalMarketingMostradoEnEstaPagina = false;
  if (avisoMarketingDia?.hay_aviso) mostrarModalMarketingDelDia(avisoMarketingDia);
}

function bloquesAvisoMarketing(data) {
  if (data?.bloques?.length) return data.bloques;
  return (data?.lineas || []).map((l) => ({
    tipo: l.tipo || "general",
    icono: "fa-bell",
    titulo: l.titulo,
    accion: l.detalle,
    cantidad: l.cantidad || 0,
    clientes: []
  }));
}

function htmlBloquesAvisoMarketing(bloques, compacto) {
  const maxChip = compacto ? 5 : 10;
  return bloques
    .map((b) => {
      const lista = b.clientes || [];
      const visibles = lista.slice(0, maxChip);
      const chips = visibles
        .map((c) => {
          const tel = c.telefono
            ? `<span class="aviso-mkt-tel">${escaparHtml(c.telefono)}</span>`
            : "";
          return `<li class="aviso-mkt-persona"><span class="aviso-mkt-nombre">${escaparHtml(c.nombre)}</span>${tel}</li>`;
        })
        .join("");
      const restantes = Math.max(0, (b.cantidad || 0) - visibles.length);
      const extra =
        restantes > 0
          ? `<p class="aviso-mkt-mas">Y ${restantes} más en <strong>Marketing → Oportunidades</strong></p>`
          : "";
      const listaHtml = chips
        ? `<ol class="aviso-mkt-lista${compacto ? " aviso-mkt-lista--compacta" : ""}">${chips}</ol>${extra}`
        : `<p class="aviso-mkt-sin-nombres"><strong>${b.cantidad}</strong> cliente(s) — mirá el detalle en Oportunidades.</p>`;

      return `<article class="aviso-mkt-bloque aviso-mkt-bloque--${escaparHtml(b.tipo)}">
        <header class="aviso-mkt-bloque-head">
          <span class="aviso-mkt-ico"><i class="fa ${escaparHtml(b.icono || "fa-bell")}" aria-hidden="true"></i></span>
          <div>
            <h3 class="aviso-mkt-bloque-titulo">${escaparHtml(b.titulo)}</h3>
            <p class="aviso-mkt-bloque-accion">${escaparHtml(b.accion)}</p>
          </div>
          <span class="aviso-mkt-cantidad">${b.cantidad || 0}</span>
        </header>
        ${listaHtml}
      </article>`;
    })
    .join("");
}

function chipsResumenAvisoMarketing(data) {
  const out = [];
  const auto = data?.pendientes_automaticos ?? 0;
  const camp = data?.pendientes_campana ?? 0;
  if (auto > 0) {
    out.push(
      `<span class="hub-mkt-chip hub-mkt-chip--auto"><i class="fa fa-bell" aria-hidden="true"></i> ${auto} automático${auto !== 1 ? "s" : ""}</span>`
    );
  }
  if (camp > 0) {
    out.push(
      `<span class="hub-mkt-chip hub-mkt-chip--campana"><i class="fa fa-bullhorn" aria-hidden="true"></i> ${camp} en campaña${camp !== 1 ? "s" : ""}</span>`
    );
  }
  return out.join("");
}

function htmlAvisoMarketingHub(data, compacto) {
  const bloques = bloquesAvisoMarketing(data);
  const total = data.total_pendientes_sugeridos || 0;
  const chips = chipsResumenAvisoMarketing(data);
  const btnCampana =
    (data?.pendientes_campana || 0) > 0
      ? `<button type="button" class="btn btn-secondary btn-sm" onclick="irAMarketingOportunidades('campana')">
          <i class="fa fa-bullhorn"></i> Ver campañas
        </button>`
      : "";
  return `
    <div class="aviso-mkt-banner-inner">
      <div class="aviso-mkt-banner-top">
        <span class="aviso-mkt-banner-ico aviso-mkt-banner-ico--hub"><i class="fa fa-paper-plane" aria-hidden="true"></i></span>
        <div class="aviso-mkt-banner-textos">
          <span class="hub-mkt-kicker">Contactar hoy</span>
          <strong class="aviso-mkt-banner-titulo">${total} contacto${total !== 1 ? "s" : ""} pendiente${total !== 1 ? "s" : ""}</strong>
          <p class="aviso-mkt-banner-sub">Cumpleaños, campañas y recordatorios — marcá <strong>Enviado</strong> en cada uno.</p>
          ${chips ? `<div class="hub-mkt-chips">${chips}</div>` : ""}
        </div>
      </div>
      <div class="aviso-mkt-bloques aviso-mkt-bloques--banner">${htmlBloquesAvisoMarketing(bloques, compacto)}</div>
      <div class="aviso-mkt-banner-actions">
        <button type="button" class="btn btn-primary btn-sm aviso-mkt-btn" onclick="irAMarketingOportunidades()">
          <i class="fa fa-paper-plane"></i> Ir a Oportunidades
        </button>
        ${btnCampana}
        <button type="button" class="btn btn-secondary btn-sm" onclick="reabrirModalMarketingDelDia()">
          Ver cartel
        </button>
      </div>
    </div>
  `;
}

function renderBannerMarketingDia(data) {
  const el = document.getElementById("alertaDiaEspecial");
  if (!el || !avisoMarketingVisible(data)) return;

  const conCampanas = (data.pendientes_campana || 0) > 0;
  el.className =
    "alerta-dia-especial alerta-marketing-dia" +
    (conCampanas ? " alerta-marketing-dia--con-campanas" : "");
  el.innerHTML = htmlAvisoMarketingHub(data, true);
  el.style.display = "block";
}

function renderDashHubContactarHoy(data) {
  ["dashHubContactarHoy", "dashHubContactarHoyEmpleado"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (!avisoMarketingVisible(data)) {
      el.style.display = "none";
      el.hidden = true;
      el.innerHTML = "";
      return;
    }
    el.hidden = false;
    el.style.display = "block";
    el.className =
      "dash-hub-contactar panel hub-mkt--dash" +
      ((data.pendientes_campana || 0) > 0 ? " hub-mkt--dash-campanas" : "");
    el.innerHTML = htmlAvisoMarketingHub(data, true);
  });
}

/** En Mi día/ Dashboard: hub dentro del panel; en otras secciones: franja arriba de todo. */
function ubicarHubMarketingSegunSeccion() {
  if (!avisoMarketingVisible(avisoMarketingDia)) return;
  const enDashboard = document.getElementById("dashboard")?.classList.contains("active");
  const banner = document.getElementById("alertaDiaEspecial");
  if (enDashboard) {
    if (banner) banner.style.display = "none";
    renderDashHubContactarHoy(avisoMarketingDia);
  } else {
    ["dashHubContactarHoy", "dashHubContactarHoyEmpleado"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.style.display = "none";
      el.hidden = true;
      el.innerHTML = "";
    });
    renderBannerMarketingDia(avisoMarketingDia);
  }
}

function actualizarBadgeMenuMarketing(data) {
  const badge = document.getElementById("badgeMenuMarketing");
  if (!badge) return;
  const n = data?.total_pendientes_sugeridos || data?.lineas?.length || 0;
  if (!data?.hay_aviso || n < 1) {
    badge.hidden = true;
    badge.textContent = "";
    return;
  }
  badge.hidden = false;
  badge.textContent = String(n > 99 ? "99+" : n);
}

function mostrarModalMarketingDelDia(data) {
  const modal = document.getElementById("modalMarketingDelDia");
  const lista = document.getElementById("modalMarketingDelDiaLista");
  const card = modal?.querySelector(".modal-marketing-dia");
  if (!modal || !lista || !data?.hay_aviso) return;

  const bloques = bloquesAvisoMarketing(data);
  const total = data.total_pendientes_sugeridos || 0;
  const tieneCampana = bloques.some((b) => b.tipo === "campana");
  const tieneAuto = bloques.some((b) => b.tipo !== "campana");

  lista.innerHTML = bloques.length
    ? htmlBloquesAvisoMarketing(bloques, false)
    : `<div class="aviso-mkt-bloque">
        <p class="aviso-mkt-bloque-accion">Tenés <strong>${total}</strong> cliente(s) por contactar en Marketing → Oportunidades.</p>
      </div>`;

  const titulo = document.getElementById("modalMarketingDelDiaTitulo");
  if (titulo) {
    if (tieneCampana && tieneAuto) titulo.textContent = "Contactos y campañas de hoy";
    else if (tieneCampana) titulo.textContent = "Campañas vigentes — contactá clientes";
    else titulo.textContent = "¿A quién contactás hoy?";
  }

  const subtit = document.getElementById("modalMarketingDelDiaSub");
  if (subtit) {
    if (tieneCampana && !tieneAuto) {
      subtit.textContent =
        "Bloques violetas = promociones activas. Descargá placas, mandá WhatsApp y marcá Enviado.";
    } else {
      subtit.textContent =
        total > 0
          ? `${total} pendiente${total !== 1 ? "s" : ""} — cumpleaños, campañas y más. Copiá, WhatsApp, Enviado.`
          : "Revisá Marketing → Oportunidades de contacto.";
    }
  }

  card?.classList.toggle("modal-marketing-dia--campanas", tieneCampana && !tieneAuto);
  card?.classList.toggle("modal-marketing-dia--mixto", tieneCampana && tieneAuto);
  modal.classList.add("open");
}

function cerrarModalMarketingDelDia() {
  document.getElementById("modalMarketingDelDia")?.classList.remove("open");
  sessionStorage.setItem(claveModalMarketingSesion(), "1");
  if (avisoMarketingDia?.hay_aviso) ubicarHubMarketingSegunSeccion();
}

function irAMarketingOportunidades(categoria) {
  irASeccion("marketing", "oportunidades");
  if (!categoria) return;
  marketingFiltros.categoria = categoria;
  marketingFiltros.pagina = 1;
  setTimeout(() => {
    document.querySelectorAll(".marketing-tab").forEach((b) => {
      b.classList.toggle("active", b.dataset.categoria === categoria);
    });
    cargarOportunidadesMarketing().catch((e) => mostrarToast(e.message, true));
  }, 250);
}

async function sintetizarAvisoDesdeOportunidades() {
  const op = await apiGet("/marketing/oportunidades?limite=1");
  const res = op.resumen || {};
  const pendientes =
    (res.urgente || 0) + (res.semana || 0) + (res.cuenta_corriente || 0) + (res.campana || 0);
  if (pendientes < 1 && (op.total || 0) < 1) return null;
  const total = pendientes > 0 ? pendientes : op.total;
  const bloques = [];
  if ((res.campana || 0) > 0) {
    bloques.push({
      tipo: "campana",
      icono: "fa-bullhorn",
      titulo: "Campañas promocionales",
      accion: "Filtrá Campañas en Oportunidades, enviá mensajes y marcá Enviado.",
      cantidad: res.campana,
      clientes: []
    });
  }
  return {
    hay_aviso: true,
    hay_aviso_campanas: (res.campana || 0) > 0,
    pendientes_automaticos: Math.max(0, total - (res.campana || 0)),
    pendientes_campana: res.campana || 0,
    campanas_aviso:
      (res.campana || 0) > 0
        ? [{ id: 0, titulo: "Campañas activas", rubro_objetivo: null, pendientes: res.campana }]
        : [],
    total_pendientes_sugeridos: total,
    bloques,
    lineas: [
      {
        titulo: "Marketing — contactos pendientes",
        detalle: `${total} cliente(s) sin marcar como enviado. Abrí Marketing → Oportunidades.`,
        cantidad: total
      }
    ]
  };
}

function aplicarAvisoMarketingDia(data) {
  const elBanner = document.getElementById("alertaDiaEspecial");
  avisoMarketingDia = data;
  if (!avisoMarketingVisible(data)) {
    if (elBanner) elBanner.style.display = "none";
    renderDashHubContactarHoy(null);
    document.getElementById("modalMarketingDelDia")?.classList.remove("open");
    document.getElementById("modalCampanasActivas")?.classList.remove("open");
    actualizarBadgeMenuMarketing(null);
    sessionStorage.removeItem(claveModalMarketingSesion());
    sessionStorage.removeItem(claveModalCampanasSesion());
    modalMarketingMostradoEnEstaPagina = false;
    return;
  }
  ubicarHubMarketingSegunSeccion();
  actualizarBadgeMenuMarketing(data);
  planificarModalesMarketingEntrada(data);
}

async function cargarAvisoMarketingDelDia() {
  try {
    let data = await apiGet("/marketing/aviso-del-dia");
    if (!data?.hay_aviso) {
      const fallback = await sintetizarAvisoDesdeOportunidades().catch(() => null);
      if (fallback) data = fallback;
    }
    aplicarAvisoMarketingDia(data);
  } catch (e) {
    console.error("cargarAvisoMarketingDelDia", e);
    try {
      const fallback = await sintetizarAvisoDesdeOportunidades();
      if (fallback) {
        aplicarAvisoMarketingDia(fallback);
        return;
      }
    } catch (_) {}
    if (/404|no encontrada|aviso/i.test(String(e.message || ""))) {
      mostrarToast(
        "El servidor no tiene la actualización de avisos de Marketing. Subí el código nuevo y reiniciá pm2.",
        true
      );
    }
  }
}

function notificarDiaEspecialNavegador(diasHoy) {
  if (!diasHoy.length || !("Notification" in window)) return;

  const clave = "notif_nav_" + new Date().toISOString().split("T")[0];
  if (sessionStorage.getItem(clave) === "1") return;

  const mostrar = () => {
    const titulo = diasHoy.length === 1
      ? `Hoy: ${diasHoy[0].nombre}`
      : `Hoy: ${diasHoy.length} días especiales en Ituarte`;
    new Notification("CRM Ituarte — Calendario comercial", {
      body: "Revisá las oportunidades de contacto en Marketing.",
      icon: "/img/logologin.png"
    });
    sessionStorage.setItem(clave, "1");
  };

  if (Notification.permission === "granted") {
    mostrar();
  } else if (Notification.permission !== "denied") {
    Notification.requestPermission().then(p => {
      if (p === "granted") mostrar();
    });
  }
}

function verificarDiaEspecialHoy(dias) {
  const hoy = new Date();
  const mes = hoy.getMonth() + 1;
  const dia = hoy.getDate();
  const diasHoy = dias.filter(d => d.mes === mes && d.dia === dia);

  if (diasHoy.length > 0) {
    notificarDiaEspecialNavegador(diasHoy);
  }

  return diasHoy;
}

async function cargarCalendarioComercial() {
  try {
    diasEspecialesGlobal = await apiGet("/marketing/dias-especiales");
    renderCalendarioAnual(diasEspecialesGlobal);
    renderProximosDiasEspeciales(diasEspecialesGlobal);
    verificarDiaEspecialHoy(diasEspecialesGlobal);
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

function paramsOportunidades() {
  const p = new URLSearchParams();
  if (marketingFiltros.buscar) p.set("buscar", marketingFiltros.buscar);
  if (marketingFiltros.categoria && marketingFiltros.categoria !== "todos") {
    p.set("categoria", marketingFiltros.categoria);
  }
  if (marketingFiltros.rubro) p.set("rubro", marketingFiltros.rubro);
  p.set("pagina", marketingFiltros.pagina);
  p.set("limite", marketingFiltros.limite);
  return p.toString();
}

function claseMotivo(categoria) {
  return categoria || "";
}

function etiquetaTipoCampanaMarketing(tipo) {
  if (!tipo) return "—";
  if (tipo === "cumpleanos") return "Cumpleaños (hoy)";
  if (tipo === "cumpleanos_proximo") return "Cumpleaños (semana)";
  if (tipo === "cuenta_corriente") return "Cuenta corriente";
  if (tipo === "dia_especial") return "Día especial";
  if (/^campana_/i.test(tipo)) return "Campaña promocional";
  return String(tipo).replace(/_/g, " ");
}

async function cargarHistorialEnviosMarketing() {
  const lista = document.getElementById("listaHistorialEnviosMarketing");
  if (!lista || !esGerente) return;
  lista.innerHTML = "<p style='color:#64748b;'>Cargando registro…</p>";
  try {
    const data = await apiGet("/marketing/historial-envios?dias=30&limite=50");
    const envios = data.envios || [];
    if (!envios.length) {
      lista.innerHTML = "<p style='color:#64748b;'>Sin envíos registrados en los últimos 30 días.</p>";
      return;
    }
    lista.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Cliente</th>
            <th>Motivo</th>
            <th>Estado</th>
            <th>Marcado por</th>
          </tr>
        </thead>
        <tbody>
          ${envios
            .map(
              (e) => `<tr>
            <td>${escaparHtml(formatearFechaHoraCRM(e.creado_en))}</td>
            <td>${escaparHtml(e.cliente_nombre || "—")}</td>
            <td>${escaparHtml(etiquetaTipoCampanaMarketing(e.tipo_campana))}</td>
            <td><span class="chip-estado chip-estado--${e.estado === "descartado" ? "descartado" : "enviado"}">${escaparHtml(e.estado || "enviado")}</span></td>
            <td>${escaparHtml(e.empleado_nombre?.trim() || "Sin dato")}</td>
          </tr>`
            )
            .join("")}
        </tbody>
      </table>
    `;
  } catch (e) {
    const hint =
      /404|no encontrada/i.test(String(e.message || ""))
        ? " El servidor no tiene la actualización (subí marketing.routes.js y reiniciá pm2)."
        : "";
    lista.innerHTML = `<p style='color:#c62828;'>No se pudo cargar el registro${e.message ? ": " + escaparHtml(e.message) : ""}.${hint}</p>`;
  }
}

window.cargarHistorialEnviosMarketing = cargarHistorialEnviosMarketing;

function renderResumenMarketing(resumen) {
  const el = document.getElementById("resumenMarketing");
  if (!el || !resumen) return;
  el.innerHTML = `
    <span class="chip-resumen"><strong>${resumen.total_clientes}</strong> pendientes</span>
    <span class="chip-resumen chip-enviado"><strong>${resumen.enviados_semana || 0}</strong> enviados (7 días)</span>
    <span class="chip-resumen"><strong>${resumen.urgente}</strong> urgentes hoy</span>
    <span class="chip-resumen"><strong>${resumen.semana}</strong> esta semana</span>
    <span class="chip-resumen"><strong>${resumen.campana}</strong> en campañas</span>
    <span class="chip-resumen"><strong>${resumen.cuenta_corriente}</strong> cuenta corriente</span>
  `;
}

function renderPaginacionMarketing(data) {
  const el = document.getElementById("paginacionMarketing");
  if (!el) return;

  if (data.total === 0) {
    el.innerHTML = "";
    return;
  }

  const desde = (data.pagina - 1) * data.limite + 1;
  const hasta = Math.min(data.pagina * data.limite, data.total);

  el.innerHTML = `
    <small>Mostrando ${desde}-${hasta} de ${data.total} clientes</small>
    <div style="display:flex;gap:8px;flex-wrap:wrap;">
      <button class="btn btn-secondary btn-sm" ${data.pagina <= 1 ? "disabled" : ""}
        onclick="cambiarPaginaMarketing(${data.pagina - 1})">Anterior</button>
      <span style="align-self:center;font-size:13px;color:#64748b;">Página ${data.pagina} de ${data.total_paginas}</span>
      <button class="btn btn-secondary btn-sm" ${data.pagina >= data.total_paginas ? "disabled" : ""}
        onclick="cambiarPaginaMarketing(${data.pagina + 1})">Siguiente</button>
    </div>
  `;
}

function cambiarPaginaMarketing(pagina) {
  marketingFiltros.pagina = Math.max(1, pagina);
  cargarOportunidadesMarketing().catch(e => mostrarToast(e.message, true));
}

function cambiarMotivoOportunidad(cardIndex, itemIndex) {
  marketingItemSeleccionado[cardIndex] = itemIndex;
  const cliente = marketingClientes[cardIndex];
  if (!cliente) return;
  const item = cliente.items[itemIndex];
  const ta = document.getElementById("msg_" + cardIndex);
  if (ta && item) ta.value = item.mensaje;
  const archivosDiv = document.getElementById("archivos_" + cardIndex);
  if (archivosDiv) archivosDiv.innerHTML = renderArchivosCampana(item.archivos);
}

function renderOportunidadesMarketing(clientes) {
  marketingClientes = clientes;
  marketingItemSeleccionado = {};
  const lista = document.getElementById("listaMarketing");

  if (clientes.length === 0) {
    const msg = marketingFiltros.categoria === "cuenta_corriente"
      ? "Los recordatorios de cuenta corriente aparecen el <strong>1° de cada mes</strong> para clientes marcados con cta. cte. en su perfil."
      : "No hay oportunidades con esos filtros. Probá otra categoría o actualizá la lista.";
    lista.innerHTML = `<p style='color:#64748b;'>${msg}</p>`;
    return;
  }

  lista.innerHTML = clientes.map((c, i) => {
    marketingItemSeleccionado[i] = 0;
    const item = c.items[0];
    const selectMotivos = c.items.length > 1
      ? `<label style="font-size:12px;color:#64748b;display:block;margin-top:8px;">Motivo a contactar:</label>
         <select class="marketing-item-select" onchange="cambiarMotivoOportunidad(${i}, parseInt(this.value, 10))">
           ${c.items.map((it, j) => `<option value="${j}">${escaparHtml(it.motivo)}</option>`).join("")}
         </select>`
      : "";

    return `
      <div class="seguimiento-item oportunidad-card" data-opp-index="${i}" style="margin-bottom:16px;">
        <strong>${escaparHtml(c.cliente_nombre)}</strong>
        ${c.cuenta_corriente ? " · Cta. cte." : ""}
        ${c.rubro ? " · " + escaparHtml(c.rubro) : ""}
        ${c.empresa ? " · " + escaparHtml(c.empresa) : ""}
        <br>
        <div class="marketing-motivos">
          ${c.items.map(it => `<span class="marketing-motivo ${claseMotivo(it.categoria)}">${escaparHtml(it.motivo)}</span>`).join("")}
        </div>
        <small style="display:block;margin:4px 0;">${escaparHtml(c.email || "")} ${c.telefono ? "· " + escaparHtml(c.telefono) : ""}</small>
        ${selectMotivos}
        <label style="font-size:12px;color:#64748b;margin-top:8px;display:block;">Mensaje (editable):</label>
        <textarea id="msg_${i}" rows="3" style="width:100%;padding:10px;border:1px solid #ddd;border-radius:8px;font-family:inherit;font-size:14px;margin-top:4px;">${escaparHtml(item.mensaje)}</textarea>
        <div id="archivos_${i}">${renderArchivosCampana(item.archivos)}</div>
        <button class="btn btn-secondary btn-sm" style="margin-top:8px;margin-right:6px;"
          onclick="copiarMensajeEditado(${i})">Copiar mensaje</button>
        <button class="btn btn-success btn-sm" style="margin-top:8px;"
          onclick="marcarEnviadoEditado(${i})">
          <i class="fa fa-check"></i> Marcar como enviado
        </button>
      </div>
    `;
  }).join("");
}

async function cargarOportunidadesMarketing() {
  const data = await apiGet("/marketing/oportunidades?" + paramsOportunidades());
  renderResumenMarketing(data.resumen);
  renderOportunidadesMarketing(data.clientes || []);
  renderPaginacionMarketing(data);

  const avisoEl = document.getElementById("avisoMarketing");
  if (avisoEl) {
    if (data.aviso) {
      avisoEl.textContent = data.aviso;
      avisoEl.style.display = "block";
    } else {
      avisoEl.style.display = "none";
    }
  }

}

async function cargarDatosTabMarketing(tab) {
  switch (tab) {
    case "calendario":
      await cargarCalendarioComercial();
      if (esGerente) await cargarEditorDiasCalendario();
      break;
    case "campanas":
      await cargarCampanasActivas();
      break;
    case "oportunidades":
      await cargarOportunidadesMarketing();
      break;
    case "plantillas":
      if (esGerente) await cargarEditorPlantillasAuto();
      break;
    case "registro":
      if (esGerente) await cargarHistorialEnviosMarketing();
      break;
  }
}

function cambiarTabMarketing(tab) {
  marketingTabActiva = tab;

  document.querySelectorAll(".marketing-seccion-tab").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.marketingTab === tab);
  });

  document.querySelectorAll(".marketing-seccion-panel").forEach(panel => {
    panel.classList.remove("active");
  });

  const panel = document.getElementById("marketingTab" + tab.charAt(0).toUpperCase() + tab.slice(1));
  if (panel) panel.classList.add("active");

  cargarDatosTabMarketing(tab);
}

async function cargarMarketing() {
  try {
    if (marketingTabActiva === "oportunidades") await cargarOportunidadesMarketing();
    if (marketingTabActiva === "campanas") await cargarCampanasActivas();
    if (marketingTabActiva === "calendario") {
      await cargarCalendarioComercial();
      if (esGerente) await cargarEditorDiasCalendario();
    }
    if (marketingTabActiva === "plantillas" && esGerente) {
      await cargarEditorPlantillasAuto();
    }
    if (marketingTabActiva === "registro" && esGerente) {
      await cargarHistorialEnviosMarketing();
    }
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

function escaparHtml(texto) {
  return (texto || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderArchivosCampana(archivos) {
  if (!archivos || archivos.length === 0) return "";
  const icono = { imagen: "fa-image", video: "fa-video", documento: "fa-file" };
  return `
    <div style="margin-top:8px;padding:8px;background:#f0f9ff;border-radius:8px;">
      <small style="color:#0369a1;font-weight:600;display:block;margin-bottom:6px;">
        <i class="fa fa-paperclip"></i> Placas / imágenes (descargá y mandá por WhatsApp):
      </small>
      ${archivos.map(a => `
        <a href="${a.url}" download="${escaparHtml(a.nombre)}" target="_blank"
           class="btn btn-secondary btn-sm" style="margin:2px 4px 2px 0;display:inline-block;">
          <i class="fa ${icono[a.tipo] || "fa-file"}"></i> ${escaparHtml(a.nombre)}
        </a>
      `).join("")}
    </div>`;
}

function obtenerMensajeEditado(index) {
  const ta = document.getElementById("msg_" + index);
  if (ta) return ta.value;
  const cliente = marketingClientes[index];
  if (!cliente) return "";
  const itemIndex = marketingItemSeleccionado[index] || 0;
  return cliente.items[itemIndex]?.mensaje || "";
}

function obtenerItemSeleccionado(index) {
  const cliente = marketingClientes[index];
  if (!cliente) return null;
  const itemIndex = marketingItemSeleccionado[index] || 0;
  return cliente.items[itemIndex] || null;
}

function copiarMensajeEditado(index) {
  const msg = obtenerMensajeEditado(index);
  navigator.clipboard.writeText(msg).then(() => mostrarToast("Mensaje copiado"));
}

async function marcarEnviadoEditado(index) {
  const item = obtenerItemSeleccionado(index);
  const cliente = marketingClientes[index];
  if (!item || !cliente) return;

  const card = document.querySelector(`.oportunidad-card[data-opp-index="${index}"]`);
  if (card) card.classList.add("oportunidad-enviada");

  try {
    const res = await apiPost("/marketing/registrar-envio", {
      cliente_id: cliente.cliente_id,
      tipo_campana: item.tipo_campana,
      mensaje: obtenerMensajeEditado(index),
      estado: "enviado"
    });

    if (res.ya_registrado) {
      mostrarToast(res.mensaje || "Este contacto ya estaba registrado — se quitó de la lista");
    } else {
      mostrarToast("Enviado — quitado de pendientes");
    }

    setTimeout(async () => {
      marketingClientes.splice(index, 1);
      if (marketingClientes.length === 0 && marketingFiltros.pagina > 1) {
        marketingFiltros.pagina--;
      }
      await cargarOportunidadesMarketing();
      await cargarAvisoMarketingDelDia();
    }, 600);
  } catch (e) {
    if (card) card.classList.remove("oportunidad-enviada");
    mostrarToast(e.message, true);
  }
}

async function cargarCampanasActivas() {
  const campanas = await apiGet("/marketing/campanas");
  const activas = campanas.filter(c => c.activo);
  const lista = document.getElementById("listaCampanasActivas");
  if (!lista) return;

  if (activas.length === 0) {
    lista.innerHTML = "<p style='color:#64748b;font-size:14px;'>No hay campañas activas en este momento.</p>";
    return;
  }

  const esAdmin = esGerente;

  lista.innerHTML = activas.map(c => `
    <div class="seguimiento-item" style="margin-bottom:12px;">
      <strong>${escaparHtml(c.titulo)}</strong>
      ${c.fecha_inicio ? `<small> · ${c.fecha_inicio} al ${c.fecha_fin || "..."}</small>` : ""}
      ${c.rubro_objetivo ? `<small> · Rubro: ${escaparHtml(c.rubro_objetivo.replace(/_/g, " "))}</small>` : ""}
      <p style="font-size:13px;margin:8px 0;white-space:pre-wrap;">${escaparHtml(c.mensaje_plantilla)}</p>
      ${renderArchivosCampana(c.archivos)}
      ${esAdmin ? `
        <div style="margin-top:8px;">
          <label class="btn btn-secondary btn-sm" style="cursor:pointer;margin-right:6px;">
            <i class="fa fa-upload"></i> Agregar archivos
            <input type="file" multiple accept="image/*,video/*,.pdf,.txt" style="display:none;"
              onchange="subirArchivosCampana(${c.id}, this)">
          </label>
          <button class="btn btn-danger btn-sm" onclick="desactivarCampana(${c.id})">Desactivar</button>
        </div>
      ` : ""}
    </div>
  `).join("");
}

async function cargarCampanas() {
  await cargarCampanasActivas();
}

async function subirArchivosCampana(campanaId, input) {
  if (!input.files.length) return;
  try {
    await apiSubirArchivos("/marketing/campanas/" + campanaId + "/archivos", input.files);
    mostrarToast("Archivos subidos");
    input.value = "";
    await cargarMarketing();
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

async function guardarCampana(e) {
  e.preventDefault();
  try {
    const campana = await apiPost("/marketing/campanas", {
      titulo: document.getElementById("campTitulo").value,
      mensaje_plantilla: document.getElementById("campMensaje").value,
      rubro_objetivo: document.getElementById("campRubro").value || null,
      fecha_inicio: document.getElementById("campInicio").value || null,
      fecha_fin: document.getElementById("campFin").value || null
    });
    const archivos = document.getElementById("campArchivos").files;
    if (archivos.length > 0) {
      await apiSubirArchivos("/marketing/campanas/" + campana.id + "/archivos", archivos);
    }
    mostrarToast(archivos.length > 0 ? "Campaña publicada con archivos" : "Campaña publicada");
    document.getElementById("formCampana").reset();
    await cargarMarketing();
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

async function desactivarCampana(id) {
  if (!confirm("¿Desactivar esta campaña?")) return;
  await apiDelete("/marketing/campanas/" + id);
  mostrarToast("Campaña desactivada");
  await cargarMarketing();
}

async function cargarEditorPlantillasAuto() {
  const plantillas = await apiGet("/marketing/plantillas");
  document.getElementById("editorPlantillas").innerHTML = plantillas.map(p => `
    <div style="margin-bottom:16px;padding:12px;background:#f8f9fa;border-radius:8px;">
      <strong>${escaparHtml(p.nombre)}</strong>
      <small style="display:block;color:#64748b;margin-top:4px;">Código: ${escaparHtml(p.codigo)}</small>
      <textarea id="tpl_${p.codigo}" rows="3" style="width:100%;margin-top:8px;padding:10px;border:1px solid #ddd;border-radius:8px;font-family:inherit;">${escaparHtml(p.plantilla)}</textarea>
      ${renderArchivosCampana(p.archivos)}
      <div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
        <button type="button" class="btn btn-primary btn-sm" onclick="guardarPlantilla('${p.codigo}')">Guardar texto</button>
        <label class="btn btn-secondary btn-sm" style="cursor:pointer;margin:0;">
          <i class="fa fa-image"></i> Subir placa / imagen
          <input type="file" multiple accept="image/*,.pdf" style="display:none;"
            onchange="subirArchivosPlantilla('${p.codigo}', this)">
        </label>
      </div>
    </div>
  `).join("");
}

async function subirArchivosPlantilla(codigo, input) {
  if (!input.files.length) return;
  try {
    await apiSubirArchivos("/marketing/plantillas/" + encodeURIComponent(codigo) + "/archivos", input.files);
    mostrarToast("Imágenes subidas");
    input.value = "";
    await cargarEditorPlantillasAuto();
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

async function subirArchivosDiaEspecial(diaId, input) {
  if (!input.files.length) return;
  try {
    await apiSubirArchivos("/marketing/dias-especiales/" + diaId + "/archivos", input.files);
    mostrarToast("Imágenes subidas");
    input.value = "";
    await cargarEditorDiasCalendario();
    await cargarCalendarioComercial();
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

async function cargarEditorDiasCalendario() {
  const dias = await apiGet("/marketing/dias-especiales");
  document.getElementById("editorDiasEspeciales").innerHTML = dias.length === 0
    ? "<p style='color:#64748b;font-size:14px;'>No hay días cargados. Agregá uno con el formulario de arriba.</p>"
    : dias.map(d => `
    <div style="margin-bottom:16px;padding:12px;background:#f8f9fa;border-radius:8px;">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:8px;">
        <div class="form-grupo" style="margin:0;">
          <label style="font-size:12px;">Nombre</label>
          <input type="text" id="dia_nombre_${d.id}" value="${escaparHtml(d.nombre)}" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:6px;">
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <div class="form-grupo" style="margin:0;">
            <label style="font-size:12px;">Mes</label>
            <input type="number" id="dia_mes_${d.id}" value="${d.mes}" min="1" max="12" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:6px;">
          </div>
          <div class="form-grupo" style="margin:0;">
            <label style="font-size:12px;">Día</label>
            <input type="number" id="dia_dia_${d.id}" value="${d.dia}" min="1" max="31" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:6px;">
          </div>
        </div>
      </div>
      <div class="form-grupo" style="margin-bottom:8px;">
        <label style="font-size:12px;">Rubro objetivo (vacío = todos)</label>
        <select id="dia_rubro_${d.id}" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:6px;">
          <option value="" ${!d.rubro_objetivo ? "selected" : ""}>Todos</option>
          <option value="arquitecto" ${d.rubro_objetivo === "arquitecto" ? "selected" : ""}>Arquitecto</option>
          <option value="electricista" ${d.rubro_objetivo === "electricista" ? "selected" : ""}>Electricista</option>
          <option value="ingeniero" ${d.rubro_objetivo === "ingeniero" ? "selected" : ""}>Ingeniero</option>
          <option value="diseñador_interiores" ${d.rubro_objetivo === "diseñador_interiores" ? "selected" : ""}>Diseñador de interiores</option>
          <option value="constructor" ${d.rubro_objetivo === "constructor" ? "selected" : ""}>Constructor</option>
          <option value="municipalidad" ${d.rubro_objetivo === "municipalidad" ? "selected" : ""}>Municipalidad</option>
          <option value="empresa_industrial" ${d.rubro_objetivo === "empresa_industrial" ? "selected" : ""}>Empresa industrial</option>
          <option value="comercio" ${d.rubro_objetivo === "comercio" ? "selected" : ""}>Comercio</option>
          <option value="cliente_mostrador" ${d.rubro_objetivo === "cliente_mostrador" ? "selected" : ""}>Cliente mostrador</option>
          <option value="disenador_inmobiliario" ${d.rubro_objetivo === "disenador_inmobiliario" ? "selected" : ""}>Diseñador inmobiliario</option>
          <option value="particular" ${d.rubro_objetivo === "particular" ? "selected" : ""}>Particular</option>
          <option value="otro" ${d.rubro_objetivo === "otro" ? "selected" : ""}>Otro</option>
        </select>
      </div>
      <label style="font-size:12px;color:#64748b;">Mensaje</label>
      <textarea id="dia_${d.id}" rows="3" style="width:100%;margin-top:4px;padding:10px;border:1px solid #ddd;border-radius:8px;font-family:inherit;">${escaparHtml(d.plantilla)}</textarea>
      ${renderArchivosCampana(d.archivos)}
      <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <button type="button" class="btn btn-primary btn-sm" onclick="guardarDiaEspecial(${d.id})">Guardar cambios</button>
        <label class="btn btn-secondary btn-sm" style="cursor:pointer;margin:0;">
          <i class="fa fa-image"></i> Subir placa
          <input type="file" multiple accept="image/*,.pdf" style="display:none;"
            onchange="subirArchivosDiaEspecial(${d.id}, this)">
        </label>
        <button type="button" class="btn btn-danger btn-sm" onclick="eliminarDiaEspecial(${d.id}, '${escaparHtml(d.nombre).replace(/'/g, "\\'")}')">Quitar del calendario</button>
      </div>
    </div>
  `).join("");
}

async function crearDiaEspecial(e) {
  e.preventDefault();
  try {
    await apiPost("/marketing/dias-especiales/nuevo", {
      nombre: document.getElementById("nuevoDiaNombre").value,
      mes: parseInt(document.getElementById("nuevoDiaMes").value, 10),
      dia: parseInt(document.getElementById("nuevoDiaDia").value, 10),
      rubro_objetivo: document.getElementById("nuevoDiaRubro").value || null,
      plantilla: document.getElementById("nuevoDiaPlantilla").value
    });
    mostrarToast("Fecha agregada al calendario");
    document.getElementById("formNuevoDiaEspecial").reset();
    await cargarEditorDiasCalendario();
    await cargarCalendarioComercial();
    await cargarMarketing();
  } catch (err) {
    mostrarToast(err.message, true);
  }
}

async function guardarPlantilla(codigo) {
  try {
    await apiPut("/marketing/plantillas/" + codigo, {
      plantilla: document.getElementById("tpl_" + codigo).value
    });
    mostrarToast("Plantilla guardada");
    await cargarEditorPlantillasAuto();
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

async function guardarDiaEspecial(id) {
  try {
    await apiPut("/marketing/dias-especiales/" + id, {
      nombre: document.getElementById("dia_nombre_" + id).value,
      mes: parseInt(document.getElementById("dia_mes_" + id).value, 10),
      dia: parseInt(document.getElementById("dia_dia_" + id).value, 10),
      rubro_objetivo: document.getElementById("dia_rubro_" + id).value || null,
      plantilla: document.getElementById("dia_" + id).value
    });
    mostrarToast("Día del calendario actualizado");
    await cargarEditorDiasCalendario();
    await cargarCalendarioComercial();
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

async function eliminarDiaEspecial(id, nombre) {
  if (!confirm(`¿Quitar "${nombre}" del calendario comercial?`)) return;
  try {
    await apiDelete("/marketing/dias-especiales/" + id);
    mostrarToast("Día eliminado del calendario");
    await cargarEditorDiasCalendario();
    await cargarCalendarioComercial();
    await cargarMarketing();
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

document.getElementById("buscarCliente").addEventListener("input", function() {
  clientesPagina = 1;
  clearTimeout(clientesBuscarTimer);
  clientesBuscarTimer = setTimeout(() => cargarClientes(), 350);
});

document.getElementById("filtroRubroCliente").addEventListener("change", function() {
  clientesPagina = 1;
  cargarClientes();
});

document.getElementById("filtroOrigenCliente")?.addEventListener("change", function() {
  clientesPagina = 1;
  cargarClientes();
});

document.getElementById("filtroPeriodoCliente").addEventListener("change", function() {
  clientesPagina = 1;
  cargarClientes();
});

const buscarEmpleadoEl = document.getElementById("buscarEmpleado");
if (buscarEmpleadoEl) {
  buscarEmpleadoEl.addEventListener("input", function() {
    empleadosPagina = 1;
    clearTimeout(empleadosBuscarTimer);
    empleadosBuscarTimer = setTimeout(() => cargarTablaEmpleados(), 350);
  });
}

const filtroEstadoEmpleadoEl = document.getElementById("filtroEstadoEmpleado");
if (filtroEstadoEmpleadoEl) {
  filtroEstadoEmpleadoEl.addEventListener("change", function() {
    empleadosPagina = 1;
    cargarTablaEmpleados();
  });
}

const filtroSucursalEmpleadoEl = document.getElementById("filtroSucursalEmpleado");
if (filtroSucursalEmpleadoEl) {
  filtroSucursalEmpleadoEl.addEventListener("change", function() {
    empleadosPagina = 1;
    cargarTablaEmpleados();
  });
}

const btnBuscarPresupuestoGlobal = document.getElementById("btnBuscarPresupuestoGlobal");
if (btnBuscarPresupuestoGlobal) {
  btnBuscarPresupuestoGlobal.addEventListener("click", () => buscarPresupuestoGlobal(1));
}
const buscarPresupuestoGlobalEl = document.getElementById("buscarPresupuestoGlobal");
if (buscarPresupuestoGlobalEl) {
  buscarPresupuestoGlobalEl.addEventListener("keydown", e => {
    if (e.key === "Enter") {
      e.preventDefault();
      buscarPresupuestoGlobal(1);
    }
  });
  buscarPresupuestoGlobalEl.addEventListener("input", function() {
    if (!this.value.trim()) {
      const cont = document.getElementById("resultadosPresupuestoGlobal");
      if (cont) { cont.style.display = "none"; cont.innerHTML = ""; }
    }
  });
}

["filtroNumeroPresupuesto", "filtroTextoPresupuesto"].forEach(id => {
  const el = document.getElementById(id);
  if (el) {
    el.addEventListener("input", function() {
      clearTimeout(presupuestosBuscarTimer);
      presupuestosBuscarTimer = setTimeout(aplicarFiltrosPresupuestosCliente, 350);
    });
  }
});
const filtroPeriodoPresupuestoEl = document.getElementById("filtroPeriodoPresupuesto");
if (filtroPeriodoPresupuestoEl) {
  filtroPeriodoPresupuestoEl.addEventListener("change", aplicarFiltrosPresupuestosCliente);
}
const filtroEmpleadoPresupuestoEl = document.getElementById("filtroEmpleadoPresupuesto");
if (filtroEmpleadoPresupuestoEl) {
  filtroEmpleadoPresupuestoEl.addEventListener("change", aplicarFiltrosPresupuestosCliente);
}

const buscarOportunidadEl = document.getElementById("buscarOportunidad");
if (buscarOportunidadEl) {
  buscarOportunidadEl.addEventListener("input", function() {
    clearTimeout(marketingBuscarTimer);
    marketingBuscarTimer = setTimeout(() => {
      marketingFiltros.buscar = this.value.trim();
      marketingFiltros.pagina = 1;
      cargarOportunidadesMarketing().catch(e => mostrarToast(e.message, true));
    }, 350);
  });
}

const filtroRubroOportunidadEl = document.getElementById("filtroRubroOportunidad");
if (filtroRubroOportunidadEl) {
  filtroRubroOportunidadEl.addEventListener("change", function() {
    marketingFiltros.rubro = this.value;
    marketingFiltros.pagina = 1;
    cargarOportunidadesMarketing().catch(e => mostrarToast(e.message, true));
  });
}

document.querySelectorAll(".marketing-seccion-tab").forEach(btn => {
  btn.addEventListener("click", () => cambiarTabMarketing(btn.dataset.marketingTab));
});

document.querySelectorAll(".marketing-tab").forEach(btn => {
  btn.addEventListener("click", function() {
    document.querySelectorAll(".marketing-tab").forEach(b => b.classList.remove("active"));
    this.classList.add("active");
    marketingFiltros.categoria = this.dataset.categoria;
    marketingFiltros.pagina = 1;
    cargarOportunidadesMarketing().catch(e => mostrarToast(e.message, true));
  });
});

async function desactivarCliente(id) {
  if (!confirm("¿Desactivar este cliente? (soft delete - no se borra de la base)")) return;
  try {
    await apiDelete("/clientes/" + id);
    mostrarToast("Cliente desactivado");
    await cargarRubrosClientes();
    await cargarClientes();
    await cargarDashboard();
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

async function guardarSeguimiento(e) {
  e.preventDefault();
  try {
    const consultaId = document.getElementById("segConsultaId").value;
    const proximo = document.getElementById("segProximo").value;

    if (!consultaId) {
      mostrarToast("Seleccioná una consulta de la lista", true);
      return;
    }

    await apiPost("/seguimientos", {
      consulta_id: parseInt(consultaId, 10),
      nota: document.getElementById("segNota").value,
      proximo_contacto: proximo || null
    });

    mostrarToast("Seguimiento guardado correctamente");
    document.getElementById("formSeguimiento").reset();
    actualizarSelectConsultas();
    await cargarDashboard();
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

async function exportarReporte(tipo, formato) {
  if (!esGerente) {
    mostrarToast("Solo el gerente puede exportar reportes", true);
    return;
  }
  try {
    const params = new URLSearchParams();

    if (tipo === "consultas") {
      const est = document.getElementById("repConsultasEstado")?.value || "activas";
      if (est === "activas") params.set("vista", "activas");
      else if (est === "todas") params.set("vista", "todas");
      else params.set("estado", est);
      params.set("dias", document.getElementById("repConsultasDias")?.value || "30");
    }

    if (tipo === "clientes") {
      const rubro = document.getElementById("repClientesRubro")?.value;
      const dias = document.getElementById("repClientesDias")?.value;
      if (rubro) params.set("rubro", rubro);
      if (dias) params.set("dias", dias);
    }

    if (tipo === "marketing") {
      params.set("dias", document.getElementById("repMarketingDias")?.value || "30");
    }

    const ext = formato === "excel" ? "xlsx" : "pdf";
    const res = await fetch(
      API_URL + `/exportar/${tipo}/${formato}?` + params.toString(),
      { headers: headersAuth() }
    );

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || "Error al exportar");
    }

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Ituarte_${tipo}_${new Date().toISOString().slice(0, 10)}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
    mostrarToast("Reporte descargado");
  } catch (e) {
    mostrarToast(e.message || "Error al exportar", true);
  }
}

async function cargarTablaEmpleados() {
  if (!esGerente) return;
  try {
    const params = new URLSearchParams();
    params.set("pagina", empleadosPagina);
    params.set("limite", String(LIMITE_EMPLEADOS_LISTA));

    const buscar = (document.getElementById("buscarEmpleado")?.value || "").trim();
    const estado = document.getElementById("filtroEstadoEmpleado")?.value || "activos";
    const sucursal = document.getElementById("filtroSucursalEmpleado")?.value || "";

    if (buscar) params.set("buscar", buscar);
    if (estado) params.set("estado", estado);
    if (sucursal) params.set("sucursal", sucursal);

    const data = await apiGet("/empleados/todos?" + params.toString());
    empleadosMeta = {
      total: data.total,
      pagina: data.pagina,
      limite: data.limite,
      total_paginas: data.total_paginas
    };
    empleadosPagina = data.pagina;

    const lista = data.empleados || [];
    const tbody = document.getElementById("tablaEmpleados");

    if (lista.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:#64748b;padding:20px;">No hay empleados con esos criterios.</td></tr>`;
    } else {
      tbody.innerHTML = lista.map(e => `
        <tr>
          <td>${escaparHtml(e.nombre_completo)}</td>
          <td>${escaparHtml(e.email)}</td>
          <td>${escaparHtml(e.cargo)}</td>
          <td>${escaparHtml(e.sucursal)}</td>
          <td>${e.activo && e.usuario_activo
            ? '<span class="badge badge-finalizado">Activo</span>'
            : '<span class="badge badge-cancelado">Inactivo</span>'}</td>
          <td>
            ${e.activo && e.usuario_activo && e.usuario_id !== usuario.id
              ? `<button class="btn btn-danger btn-sm" onclick='desactivarEmpleado(${e.id}, ${JSON.stringify(e.nombre_completo)})'>Desactivar</button>`
              : "—"}
          </td>
        </tr>
      `).join("");
    }

    renderResumenEmpleados(data);
    renderPaginacionTabla("paginacionEmpleados", empleadosMeta, "cambiarPaginaEmpleados");
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

function renderResumenEmpleados(data) {
  const el = document.getElementById("resumenEmpleados");
  if (!el) return;

  const estado = document.getElementById("filtroEstadoEmpleado")?.value || "activos";
  const sucursal = document.getElementById("filtroSucursalEmpleado")?.value || "";
  const buscar = (document.getElementById("buscarEmpleado")?.value || "").trim();

  const etiquetaEstado = {
    activos: "solo activos",
    inactivos: "solo inactivos",
    todos: "activos e inactivos"
  }[estado] || "solo activos";

  let texto = `${data.total} empleado${data.total !== 1 ? "s" : ""} · ${etiquetaEstado}`;
  if (sucursal) texto += ` · Sucursal: ${sucursal}`;
  if (buscar) texto += ` · Búsqueda: “${buscar}”`;
  texto += " · Datos filtrados en el servidor (no se trae toda la base).";

  el.textContent = texto;
}

function cambiarPaginaEmpleados(pagina) {
  empleadosPagina = pagina;
  cargarTablaEmpleados();
}

async function crearEmpleado(e) {
  e.preventDefault();
  try {
    const password = document.getElementById("empPassword").value.trim();
    const body = {
      nombre: document.getElementById("empNombre").value,
      apellido: document.getElementById("empApellido").value,
      email: document.getElementById("empEmail").value,
      telefono: document.getElementById("empTelefono").value,
      cargo: document.getElementById("empCargo").value,
      sucursal: document.getElementById("empSucursal").value
    };
    if (password) body.password = password;

    const data = await apiPost("/empleados", body);

    alert(
      `Empleado creado correctamente.\n\n` +
      `Email: ${data.email}\n` +
      `Contraseña: ${data.password_temporal}\n\n` +
      `Copiá estos datos y compartilos con la persona. ` +
      `Puede ingresar en login.html y cambiar la contraseña desde Recuperar contraseña.`
    );

    document.getElementById("formNuevoEmpleado").reset();
    await cargarTablaEmpleados();
    await cargarEmpleados();
  } catch (err) {
    mostrarToast(err.message, true);
  }
}

async function desactivarEmpleado(id, nombre) {
  if (!confirm(`¿Desactivar a ${nombre}? Ya no podrá ingresar al CRM.`)) return;
  try {
    await apiPut("/empleados/" + id + "/desactivar", {});
    mostrarToast("Empleado desactivado");
    await cargarTablaEmpleados();
    await cargarEmpleados();
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

/* ——— Catálogo web (productos del sitio) ——— */
let catalogoBuscarTimer = null;
let categoriasCatalogo = [];
let productosCatalogoCache = [];
let catalogoPaginaActual = 1;
const CATALOGO_LIMITE_POR_PAGINA = 24;
let catalogoListadoMeta = { total: 0, paginas: 0, pagina: 1, limite: CATALOGO_LIMITE_POR_PAGINA };

function urlPaginaPublica(archivo) {
  if (!archivo) return "#";
  const file = String(archivo).trim().replace(/^\//, "");
  if (!file) return "#";
  return `${window.location.origin}/${encodeURI(file)}`;
}

function urlFichaProducto(producto) {
  if (producto && typeof producto === "object") {
    const slug = (producto.slug || "").trim();
    if (slug) {
      return `${window.location.origin}/p/${encodeURIComponent(slug)}`;
    }
    return urlPaginaPublica(producto.pagina_html);
  }
  return urlPaginaPublica(producto);
}

function paginaListadoDeCategoria(categoriaId) {
  if (!categoriaId || !categoriasCatalogo?.length) return null;
  const id = Number(categoriaId);
  const cat = categoriasCatalogo.find((c) => Number(c.id) === id);
  return cat?.pagina_listado || null;
}

async function cargarCategoriasCatalogo() {
  try {
    categoriasCatalogo = await apiGet("/catalogo-productos/categorias");
    const opts = categoriasCatalogo
      .map((c) => `<option value="${c.id}">${c.nombre} (${c.total_productos || 0})</option>`)
      .join("");
    const filtro = document.getElementById("filtroCategoriaCatalogo");
    const selEdit = document.getElementById("catalogoCategoriaId");
    if (filtro) {
      filtro.innerHTML = `<option value="">Todas las categorías</option>${opts}`;
    }
    if (selEdit) {
      selEdit.innerHTML = opts;
    }
    bindCatalogoCategoriaGrillaLink();
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

function imagenMiniCatalogoCrm(p) {
  let src = (p.imagen_portada || "").trim();
  if (!src && Array.isArray(p.imagenes) && p.imagenes[0]) src = String(p.imagenes[0]).trim();
  if (!src) return "/img/LOGO.png";
  if (/^https?:\/\//i.test(src)) return src;
  return src.startsWith("/") ? src : "/" + src.replace(/^\//, "");
}

function escHtmlCatalogo(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

async function cargarCatalogoProductos(opciones) {
  try {
    const resetPagina = opciones && opciones.resetPagina;
    if (resetPagina) catalogoPaginaActual = 1;

    const params = new URLSearchParams();
    const buscar = (document.getElementById("buscarCatalogo")?.value || "").trim();
    const cat = document.getElementById("filtroCategoriaCatalogo")?.value || "";
    const pub = document.getElementById("filtroPublicadoCatalogo")?.value || "";

    if (buscar) params.set("buscar", buscar);
    if (cat) params.set("categoria_id", cat);
    if (pub === "0" || pub === "1") params.set("publicado", pub);
    params.set("pagina", String(catalogoPaginaActual));
    params.set("limite", String(CATALOGO_LIMITE_POR_PAGINA));

    const data = await apiGet("/catalogo-productos?" + params.toString());
    if (Array.isArray(data)) {
      productosCatalogoCache = data;
      catalogoListadoMeta = {
        total: data.length,
        paginas: 1,
        pagina: 1,
        limite: data.length
      };
    } else {
      productosCatalogoCache = data.items || [];
      catalogoListadoMeta = {
        total: data.total ?? productosCatalogoCache.length,
        paginas: data.paginas ?? 1,
        pagina: data.pagina ?? 1,
        limite: data.limite ?? CATALOGO_LIMITE_POR_PAGINA
      };
      catalogoPaginaActual = catalogoListadoMeta.pagina;
    }
    renderCatalogoLista(productosCatalogoCache);
    renderResumenCatalogo();
    renderPaginacionCatalogo();
    renderCatalogoStatsChips();
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

function renderCatalogoStatsChips() {
  const el = document.getElementById("catalogoStatsChips");
  if (!el) return;
  const { total, pagina, paginas } = catalogoListadoMeta;
  const enPagina = productosCatalogoCache.length;
  el.innerHTML = `
    <span class="catalogo-stat-chip"><strong>${total}</strong> en catálogo</span>
    <span class="catalogo-stat-chip">Página <strong>${pagina}</strong> / ${paginas || 1}</span>
    <span class="catalogo-stat-chip"><strong>${enPagina}</strong> visibles</span>`;
}

function renderResumenCatalogo() {
  const el = document.getElementById("resumenCatalogo");
  if (!el) return;
  const buscar = (document.getElementById("buscarCatalogo")?.value || "").trim();
  const { total, pagina, paginas, limite } = catalogoListadoMeta;
  const desde = total ? (pagina - 1) * limite + 1 : 0;
  const hasta = Math.min(pagina * limite, total);
  if (!total) {
    el.textContent = buscar
      ? "Sin resultados. Probá otro término o quitá filtros."
      : "No hay productos con estos filtros.";
    return;
  }
  el.textContent = buscar
    ? `Resultados para «${buscar}»: ${total} producto${total !== 1 ? "s" : ""} (mostrando ${desde}–${hasta}).`
    : `Mostrando ${desde}–${hasta} de ${total} productos. Usá el buscador para ir directo a uno.`;
}

function renderPaginacionCatalogo() {
  const nav = document.getElementById("catalogoPaginacion");
  if (!nav) return;
  const { paginas, pagina, total } = catalogoListadoMeta;
  if (!total || paginas <= 1) {
    nav.hidden = true;
    nav.innerHTML = "";
    return;
  }
  nav.hidden = false;
  nav.innerHTML = `
    <button type="button" class="btn btn-secondary btn-sm" data-catalogo-pag="prev" ${pagina <= 1 ? "disabled" : ""}>
      <i class="fa fa-chevron-left"></i> Anterior
    </button>
    <span class="catalogo-paginacion-info">Página ${pagina} de ${paginas}</span>
    <button type="button" class="btn btn-secondary btn-sm" data-catalogo-pag="next" ${pagina >= paginas ? "disabled" : ""}>
      Siguiente <i class="fa fa-chevron-right"></i>
    </button>`;
  nav.querySelector('[data-catalogo-pag="prev"]')?.addEventListener("click", () => {
    if (catalogoPaginaActual > 1) {
      catalogoPaginaActual--;
      cargarCatalogoProductos();
    }
  });
  nav.querySelector('[data-catalogo-pag="next"]')?.addEventListener("click", () => {
    if (catalogoPaginaActual < paginas) {
      catalogoPaginaActual++;
      cargarCatalogoProductos();
    }
  });
}

function renderCatalogoLista(lista) {
  const cont = document.getElementById("catalogoLista");
  if (!cont) return;

  if (!lista.length) {
    cont.innerHTML = `<p class="catalogo-listado-vacio"><i class="fa fa-box-open"></i> No hay productos con esos filtros.</p>`;
    return;
  }

  cont.innerHTML = lista
    .map((p) => {
      const codigos = (p.codigos || []).slice(0, 3).join(", ");
      const extraCod = (p.codigos || []).length > 3 ? "…" : "";
      const pub = p.publicado === 1 || p.publicado === true;
      const grilla = (p.nombre_grilla || "").trim();
      const slug = (p.slug || "").trim();
      const img = escAttrCatalogo(imagenMiniCatalogoCrm(p));
      const accionesGerente = esGerente
        ? `
          <button type="button" class="btn btn-secondary btn-sm" data-editar-catalogo-id="${p.id}">Editar</button>
          <button type="button" class="btn btn-secondary btn-sm" data-toggle-pub-catalogo="${p.id}" data-toggle-pub-val="${pub ? 0 : 1}">${pub ? "Ocultar" : "Publicar"}</button>
          <button type="button" class="btn btn-danger btn-sm" data-baja-catalogo-id="${p.id}" data-baja-catalogo-nombre="${escAttrCatalogo(p.nombre)}">Baja</button>`
        : "";
      return `
    <article class="catalogo-producto-card ${pub ? "is-publicado" : "is-oculto"}">
      <div class="catalogo-producto-card-media">
        <img src="${img}" alt="" loading="lazy" width="120" height="120">
        <span class="catalogo-producto-estado ${pub ? "catalogo-producto-estado--pub" : "catalogo-producto-estado--oculto"}">${pub ? "En web" : "Oculto"}</span>
      </div>
      <div class="catalogo-producto-card-body">
        <p class="catalogo-producto-categoria">${escHtmlCatalogo(p.categoria_nombre || "—")}</p>
        <h3 class="catalogo-producto-nombre">${escHtmlCatalogo(p.nombre)}</h3>
        ${grilla ? `<p class="catalogo-producto-grilla">Grilla: ${escHtmlCatalogo(grilla)}</p>` : ""}
        ${slug ? `<p class="catalogo-producto-slug">/p/${escHtmlCatalogo(slug)}</p>` : ""}
        <p class="catalogo-producto-codigos">${codigos ? `Cód. ${escHtmlCatalogo(codigos + extraCod)}` : "Sin códigos"}</p>
      </div>
      <div class="catalogo-producto-card-acciones">
        <a class="btn btn-primary btn-sm" href="${urlFichaProducto(p)}" target="_blank" rel="noopener">
          <i class="fa fa-external-link-alt"></i> Ver ficha
        </a>
        ${accionesGerente}
      </div>
    </article>`;
    })
    .join("");

  cont.querySelectorAll("[data-editar-catalogo-id]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      abrirEditarCatalogo(btn.getAttribute("data-editar-catalogo-id"));
    });
  });
  cont.querySelectorAll("[data-toggle-pub-catalogo]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      alternarPublicadoCatalogo(
        btn.getAttribute("data-toggle-pub-catalogo"),
        btn.getAttribute("data-toggle-pub-val") === "1"
      );
    });
  });
  cont.querySelectorAll("[data-baja-catalogo-id]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      const id = btn.getAttribute("data-baja-catalogo-id");
      const nombre = btn.getAttribute("data-baja-catalogo-nombre") || "";
      desactivarProductoCatalogo(id, nombre);
    });
  });
}

const CATALOGO_LISTA_CRUDAS_ID = "catalogoImagenesCrudasLista";
const CATALOGO_LISTA_FOTOM_ID = "catalogoImagenesFotomLista";

function escAttrCatalogo(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;");
}

function normalizarTextoDescripcionCrm(text) {
  const raw = String(text || "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  return raw.replace(/\s+/g, " ").trim();
}

/** Separa "50w 6000k" o "50w|6000k" en varias etiquetas para inputs distintos. */
function splitCaracteristicaToken(text) {
  const raw = String(text || "").trim();
  if (!raw) return [];
  let parts = raw.split(/[\n|;]+/).map((s) => s.trim()).filter(Boolean);
  if (parts.length === 1) {
    const one = parts[0];
    if (/\s{2,}/.test(one)) {
      parts = one.split(/\s{2,}/).map((s) => s.trim()).filter(Boolean);
    } else if (/^(\S+(?:\s+\S+)?)$/.test(one) && one.length <= 48 && /\s/.test(one)) {
      const tokens = one.split(/\s+/).filter(Boolean);
      if (tokens.length >= 2 && tokens.length <= 6) parts = tokens;
    }
  }
  return parts;
}

function parseCaracteristicasProducto(p) {
  let list = [];
  if (Array.isArray(p.caracteristicas_list) && p.caracteristicas_list.length) {
    list = p.caracteristicas_list.flatMap((item) => splitCaracteristicaToken(item));
  } else if (p.caracteristicas) {
    list = splitCaracteristicaToken(p.caracteristicas);
  }
  return list.length ? list : [""];
}

function actualizarPreviewCaracteristicas() {
  const prev = document.getElementById("catalogoCaracteristicasPreview");
  if (!prev) return;
  const vals = leerCaracteristicasForm();
  if (!vals.length) {
    prev.innerHTML = "";
    prev.hidden = true;
    return;
  }
  prev.hidden = false;
  prev.innerHTML = vals.map((v) => `<span class="catalogo-carac-pill">${escAttrCatalogo(v)}</span>`).join("");
}

function renderCatalogoCaracteristicas(valores) {
  const cont = document.getElementById("catalogoCaracteristicasLista");
  if (!cont) return;
  const list = valores?.length ? valores : [""];
  cont.innerHTML = list
    .map(
      (v, i) => `
    <div class="catalogo-fila-input">
      <span class="catalogo-fila-num">${i + 1}</span>
      <input type="text" class="catalogo-caracteristica-input" value="${escAttrCatalogo(v)}" placeholder="Ej. 50w">
      <button type="button" class="btn btn-secondary btn-sm catalogo-btn-quitar" title="Quitar">&times;</button>
    </div>`
    )
    .join("");
  cont.querySelectorAll(".catalogo-btn-quitar").forEach((btn) => {
    btn.addEventListener("click", () => {
      btn.closest(".catalogo-fila-input")?.remove();
      if (!cont.querySelector(".catalogo-caracteristica-input")) {
        renderCatalogoCaracteristicas([""]);
      } else {
        actualizarPreviewCaracteristicas();
      }
    });
  });
  cont.querySelectorAll(".catalogo-caracteristica-input").forEach((inp) => {
    inp.addEventListener("input", actualizarPreviewCaracteristicas);
  });
  actualizarPreviewCaracteristicas();
}

function leerCaracteristicasForm() {
  return [...document.querySelectorAll(".catalogo-caracteristica-input")]
    .map((i) => i.value.trim())
    .filter(Boolean);
}

function bindSubidaImagenFila(fila) {
  const input = fila.querySelector(".catalogo-imagen-file");
  if (!input || input.dataset.bound) return;
  input.dataset.bound = "1";
  input.addEventListener("change", async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const data = await apiSubirImagenCatalogo(file);
      fila.querySelector(".catalogo-imagen-ruta").value = data.ruta;
      const wrap = fila.querySelector(".catalogo-imagen-preview-wrap");
      if (wrap) {
        wrap.innerHTML = `<img src="${escAttrCatalogo(data.ruta)}" alt="" class="catalogo-imagen-preview">`;
      }
      mostrarToast("Imagen subida al sitio");
    } catch (e) {
      mostrarToast(e.message, true);
    } finally {
      input.value = "";
    }
  });
  fila.querySelector("[data-quitar-img]")?.addEventListener("click", () => {
    fila.querySelector(".catalogo-imagen-ruta").value = "";
    const wrap = fila.querySelector(".catalogo-imagen-preview-wrap");
    if (wrap) wrap.innerHTML = `<div class="catalogo-imagen-vacio"><i class="fa fa-image"></i></div>`;
  });
}

function etiquetaFilaImagenCatalogo(tipo, indice) {
  if (tipo === "fotom") return indice === 0 ? "Fotomontaje" : `Fotomontaje ${indice + 1}`;
  return indice === 0 ? "Foto cruda" : `Foto cruda ${indice + 1}`;
}

function renumerarFilasImagenCatalogo(cont) {
  if (!cont) return;
  const tipo = cont.dataset.tipoImagen || "cruda";
  cont.querySelectorAll(".catalogo-fila-imagen").forEach((fila, i) => {
    const lab = fila.querySelector(".catalogo-fila-label");
    if (lab) lab.textContent = etiquetaFilaImagenCatalogo(tipo, i);
  });
}

function moverFilaImagenCatalogo(fila, delta) {
  const cont = fila?.parentElement;
  if (!cont) return;
  const rows = [...cont.querySelectorAll(":scope > .catalogo-fila-imagen")];
  const i = rows.indexOf(fila);
  const j = i + delta;
  if (j < 0 || j >= rows.length) return;
  if (delta < 0) cont.insertBefore(fila, rows[j]);
  else cont.insertBefore(rows[j], fila);
  renumerarFilasImagenCatalogo(cont);
}

function crearFilaImagenCatalogo(ruta, tipo, indice) {
  const etiqueta = etiquetaFilaImagenCatalogo(tipo, indice);
  const preview = ruta ? escAttrCatalogo(ruta) : "";
  const div = document.createElement("div");
  div.className = "catalogo-fila-imagen";
  div.innerHTML = `
    <div class="catalogo-imagen-preview-wrap">
      ${preview ? `<img src="${preview}" alt="" class="catalogo-imagen-preview">` : `<div class="catalogo-imagen-vacio"><i class="fa fa-image"></i></div>`}
    </div>
    <div class="catalogo-imagen-datos">
      <span class="catalogo-fila-label">${escAttrCatalogo(etiqueta)}</span>
      <input type="text" class="catalogo-imagen-ruta" value="${escAttrCatalogo(ruta)}" readonly placeholder="Sin archivo — Subir imagen">
      <div class="catalogo-imagen-acciones">
        <button type="button" class="btn btn-secondary btn-sm" data-mover-img-up title="Mover arriba en la lista">
          <i class="fa fa-file-export" aria-hidden="true"></i>
        </button>
        <label class="btn btn-secondary btn-sm catalogo-btn-subir">
          <i class="fa fa-upload" aria-hidden="true"></i> Subir imagen
          <input type="file" accept="image/*" hidden class="catalogo-imagen-file">
        </label>
        <button type="button" class="btn btn-secondary btn-sm catalogo-btn-quitar-img" data-quitar-img title="Quitar esta foto">
          <i class="fa fa-trash" aria-hidden="true"></i>
        </button>
      </div>
    </div>`;
  div.querySelector("[data-mover-img-up]")?.addEventListener("click", () => moverFilaImagenCatalogo(div, -1));
  bindSubidaImagenFila(div);
  return div;
}

function renderCatalogoListaImagenes(contId, rutas, tipo) {
  const cont = document.getElementById(contId);
  if (!cont) return;
  const list = Array.isArray(rutas) ? [...rutas] : [];
  if (tipo === "cruda" && list.length === 0) list.push("");
  cont.innerHTML = "";
  list.forEach((ruta, i) => cont.appendChild(crearFilaImagenCatalogo(ruta, tipo, i)));
}

function separarImagenesProductoParaEditor(imagenes) {
  const crudas = [];
  const fotom = [];
  for (const src of imagenes || []) {
    const s = String(src || "").trim();
    if (!s) continue;
    if (esImagenFotomontajeFichaCrm(s)) fotom.push(s);
    else crudas.push(s);
  }
  return { crudas, fotom };
}

function renderCatalogoGaleriaFicha(imagenes) {
  const { crudas, fotom } = separarImagenesProductoParaEditor(imagenes);
  renderCatalogoListaImagenes(CATALOGO_LISTA_CRUDAS_ID, crudas, "cruda");
  renderCatalogoListaImagenes(CATALOGO_LISTA_FOTOM_ID, fotom, "fotom");
}

function renderCatalogoImagenesVacias() {
  renderCatalogoListaImagenes(CATALOGO_LISTA_CRUDAS_ID, [""], "cruda");
  renderCatalogoListaImagenes(CATALOGO_LISTA_FOTOM_ID, [], "fotom");
}

function leerRutasListaImagen(contId) {
  const cont = document.getElementById(contId);
  if (!cont) return [];
  return [...cont.querySelectorAll(".catalogo-imagen-ruta")]
    .map((i) => i.value.trim())
    .filter(Boolean);
}

function leerImagenesForm() {
  return [
    ...leerRutasListaImagen(CATALOGO_LISTA_CRUDAS_ID),
    ...leerRutasListaImagen(CATALOGO_LISTA_FOTOM_ID)
  ];
}

function etiquetaGrillaDesdeNombre(nombre) {
  let s = String(nombre || "").trim();
  s = s
    .replace(/^aplique\s+/i, "")
    .replace(/^colgante\s+/i, "")
    .replace(/^velador\s+/i, "")
    .replace(/^plaf[oó]n\s+/i, "");
  return s || String(nombre || "").trim();
}

function slugifyCatalogoNombre(nombre) {
  return String(nombre || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function setCatalogoEditorModo(modo, producto) {
  const slugWrap = document.getElementById("catalogoSlugWrap");
  const link = document.getElementById("catalogoLinkWeb");
  const pag = document.getElementById("catalogoPaginaHtml");
  const btnGuardar = document.getElementById("btnGuardarCatalogo");
  const esNuevo = modo === "new";
  if (slugWrap) slugWrap.hidden = !esNuevo;
  if (link) link.hidden = esNuevo;
  if (btnGuardar) {
    btnGuardar.innerHTML = esNuevo
      ? '<i class="fa fa-check-circle"></i> Crear y publicar'
      : '<i class="fa fa-check-circle"></i> Guardar y publicar';
  }
  if (pag) {
    if (esNuevo) pag.textContent = "(automático: slug.html)";
    else if (producto) {
      const slug = (producto.slug || "").trim();
      pag.textContent = producto.pagina_html
        ? `${producto.pagina_html}${slug ? " · /p/" + slug : ""}`
        : slug
          ? "/p/" + slug
          : "—";
    }
  }
  actualizarCatalogoEditorAccionesVisibilidad(esNuevo ? null : producto);
}

function bindSlugCatalogoDesdeNombre() {
  const nom = document.getElementById("catalogoNombre");
  const slug = document.getElementById("catalogoSlug");
  if (!nom || !slug || nom.dataset.slugSync) return;
  nom.dataset.slugSync = "1";
  nom.addEventListener("input", () => {
    if (slug.dataset.manual === "1") return;
    slug.value = slugifyCatalogoNombre(nom.value);
  });
  slug.addEventListener("input", () => {
    if (slug.value.trim()) slug.dataset.manual = "1";
    else delete slug.dataset.manual;
    slug.value = slugifyCatalogoNombre(slug.value);
  });
}

function mostrarVistaEditorCatalogo(tituloSeccionTexto) {
  const editor = document.getElementById("catalogoVistaEditor");
  const lista = document.getElementById("catalogoVistaLista");
  if (!editor || !lista) {
    mostrarToast("Actualizá crm-admin.html (Ctrl+F5).", true);
    return false;
  }
  lista.hidden = true;
  editor.hidden = false;
  const tituloSeccion = document.getElementById("tituloSeccion");
  if (tituloSeccion) tituloSeccion.textContent = tituloSeccionTexto;
  window.scrollTo({ top: 0, behavior: "smooth" });
  return true;
}

function bindSyncTitulosEditorCatalogo() {
  const nomInp = document.getElementById("catalogoNombre");
  const titHdr = document.getElementById("catalogoEditorTitulo");
  const subHdr = document.getElementById("catalogoEditorSubtitulo");
  const subInp = document.getElementById("catalogoSubtitulo");
  if (nomInp && titHdr && !nomInp.dataset.syncHdr) {
    nomInp.dataset.syncHdr = "1";
    nomInp.addEventListener("input", () => {
      titHdr.textContent = nomInp.value.trim() || "Producto";
    });
  }
  if (subInp && subHdr && !subInp.dataset.syncHdr) {
    subInp.dataset.syncHdr = "1";
    subInp.addEventListener("input", () => {
      subHdr.textContent = subInp.value.trim() || "";
    });
  }
}

async function abrirNuevoCatalogo() {
  if (!esGerente) {
    mostrarToast("Solo administradores pueden dar de alta productos.", true);
    return;
  }
  if (!categoriasCatalogo?.length) {
    await cargarCategoriasCatalogo();
  }
  if (!mostrarVistaEditorCatalogo("Nuevo producto")) return;

  const setVal = (elId, val) => {
    const el = document.getElementById(elId);
    if (el) el.value = val;
  };

  setVal("catalogoProductoId", "");
  setVal("catalogoNombre", "");
  setVal("catalogoSubtitulo", "");
  setVal("catalogoDescripcion", "");

  const slugInp = document.getElementById("catalogoSlug");
  if (slugInp) {
    slugInp.value = "";
    delete slugInp.dataset.manual;
  }

  const grillaInp = document.getElementById("catalogoNombreGrilla");
  if (grillaInp) {
    delete grillaInp.dataset.manual;
    grillaInp.value = "";
  }

  const catPref = document.getElementById("filtroCategoriaCatalogo")?.value || "";
  setVal("catalogoCategoriaId", catPref || categoriasCatalogo[0]?.id || "");
  setVal("catalogoPublicado", "1");

  bindSyncNombreGrillaCatalogo();
  bindSlugCatalogoDesdeNombre();
  renderCatalogoImagenPortada("");
  bindCatalogoImagenPortadaUpload();
  actualizarEnlaceListadoCatalogo(document.getElementById("catalogoCategoriaId")?.value);

  renderCatalogoCaracteristicas([]);
  renderCatalogoImagenesVacias();
  const chkSin = document.getElementById("catalogoSinColores");
  if (chkSin) chkSin.checked = false;
  renderCatalogoColores([]);
  toggleCatalogoSinColores();

  const chkNov = document.getElementById("catalogoHomeNovedades");
  const chkIdeas = document.getElementById("catalogoHomeIdeas");
  const chkNuevos = document.getElementById("catalogoHomeNuevos");
  if (chkNov) chkNov.checked = false;
  if (chkIdeas) chkIdeas.checked = false;
  if (chkNuevos) chkNuevos.checked = false;
  setVal("catalogoHomeNovedadesOrden", "0");
  setVal("catalogoHomeIdeasOrden", "0");
  setVal("catalogoHomeNuevosOrden", "0");
  setVal("catalogoHomeNovedadesLead", "");
  renderCatalogoHomeBanner("");
  bindCatalogoHomeBannerUpload();

  const tit = document.getElementById("catalogoEditorTitulo");
  const sub = document.getElementById("catalogoEditorSubtitulo");
  if (tit) tit.textContent = "Nuevo producto";
  if (sub) {
    const catId = document.getElementById("catalogoCategoriaId")?.value;
    const cat = categoriasCatalogo.find((c) => String(c.id) === String(catId));
    sub.textContent = cat?.nombre || "Elegí categoría";
  }

  setCatalogoEditorModo("new");
  bindSyncTitulosEditorCatalogo();
}

function etiquetaGrillaSugerida(p) {
  if (p.nombre_grilla && String(p.nombre_grilla).trim()) return String(p.nombre_grilla).trim();
  return etiquetaGrillaDesdeNombre(p.nombre);
}

function bindSyncNombreGrillaCatalogo() {
  const nomInp = document.getElementById("catalogoNombre");
  const grillaInp = document.getElementById("catalogoNombreGrilla");
  if (!nomInp || !grillaInp) return;

  if (!grillaInp.dataset.boundManual) {
    grillaInp.dataset.boundManual = "1";
    grillaInp.addEventListener("input", () => {
      grillaInp.dataset.manual = "1";
    });
  }

  if (nomInp.dataset.boundGrillaSync) return;
  nomInp.dataset.boundGrillaSync = "1";
  nomInp.addEventListener("input", () => {
    if (grillaInp.dataset.manual === "1") return;
    grillaInp.value = etiquetaGrillaDesdeNombre(nomInp.value);
  });
}

function esImagenFotomontajeFichaCrm(src) {
  const s = String(src || "").toLowerCase();
  return /fotomont|foto-?mont|ambientad/.test(s);
}

function renderCatalogoImagenPortada(ruta) {
  const prev = document.getElementById("catalogoImagenPortadaPreview");
  const inp = document.getElementById("catalogoImagenPortadaRuta");
  if (inp) inp.value = ruta || "";
  if (!prev) return;
  prev.innerHTML = ruta
    ? `<img src="${escAttrCatalogo(ruta)}" alt="" class="catalogo-imagen-preview">`
    : `<div class="catalogo-imagen-vacio"><i class="fa fa-image"></i></div>`;
}

function actualizarEnlaceListadoCatalogo(categoriaId) {
  const link = document.getElementById("catalogoEnlaceListado");
  if (!link) return;
  const pagina =
    paginaListadoDeCategoria(categoriaId) ||
    paginaListadoDeCategoria(document.getElementById("catalogoCategoriaId")?.value);
  if (pagina) {
    link.href = urlPaginaPublica(pagina);
    link.textContent = pagina;
    link.hidden = false;
  } else {
    link.href = "#";
    link.textContent = "Sin página de listado en la categoría";
    link.hidden = false;
  }
}

function bindCatalogoCategoriaGrillaLink() {
  const sel = document.getElementById("catalogoCategoriaId");
  if (!sel || sel.dataset.grillaLinkBound) return;
  sel.dataset.grillaLinkBound = "1";
  sel.addEventListener("change", () => {
    actualizarEnlaceListadoCatalogo(sel.value);
  });
}

function bindCatalogoImagenPortadaUpload() {
  const input = document.getElementById("catalogoImagenPortadaFile");
  if (!input || input.dataset.bound) return;
  input.dataset.bound = "1";
  input.addEventListener("change", async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const data = await apiSubirImagenCatalogo(file);
      renderCatalogoImagenPortada(data.ruta);
      mostrarToast("Miniatura de grilla actualizada");
    } catch (e) {
      mostrarToast(e.message, true);
    } finally {
      input.value = "";
    }
  });

  const btnQuitar = document.getElementById("btnQuitarImagenPortada");
  if (btnQuitar && !btnQuitar.dataset.bound) {
    btnQuitar.dataset.bound = "1";
    btnQuitar.addEventListener("click", () => {
      renderCatalogoImagenPortada("");
      mostrarToast("Miniatura quitada (guardá para aplicar en la web)");
    });
  }
}

function actualizarCatalogoEditorAccionesVisibilidad(producto) {
  const wrap = document.getElementById("catalogoEditorAccionesWeb");
  const btnPub = document.getElementById("btnCatalogoEditorTogglePub");
  if (!wrap || !btnPub) return;

  if (!esGerente || !producto) {
    wrap.hidden = true;
    return;
  }
  wrap.hidden = false;
  wrap.dataset.productoId = String(producto.id);
  wrap.dataset.productoNombre = producto.nombre || "";

  const pub = producto.publicado === 1 || producto.publicado === true;
  if (pub) {
    btnPub.innerHTML = '<i class="fa fa-eye-slash" aria-hidden="true"></i> Ocultar de la web';
    btnPub.dataset.siguientePub = "0";
  } else {
    btnPub.innerHTML = '<i class="fa fa-eye" aria-hidden="true"></i> Publicar en la web';
    btnPub.dataset.siguientePub = "1";
  }
}

async function catalogoEditorTogglePublicado() {
  const wrap = document.getElementById("catalogoEditorAccionesWeb");
  const id = wrap?.dataset.productoId || document.getElementById("catalogoProductoId")?.value;
  if (!id) return;
  const siguiente = document.getElementById("btnCatalogoEditorTogglePub")?.dataset.siguientePub === "1";
  await alternarPublicadoCatalogo(id, siguiente, { includeVitrinaFromForm: true });
  const sel = document.getElementById("catalogoPublicado");
  if (sel) sel.value = siguiente ? "1" : "0";
  const nombre = document.getElementById("catalogoEditorTitulo")?.textContent || "";
  actualizarCatalogoEditorAccionesVisibilidad({
    id: Number(id),
    nombre,
    publicado: siguiente ? 1 : 0
  });
}

function catalogoEditorDarDeBaja() {
  const wrap = document.getElementById("catalogoEditorAccionesWeb");
  const id = wrap?.dataset.productoId || document.getElementById("catalogoProductoId")?.value;
  const nombre =
    wrap?.dataset.productoNombre ||
    document.getElementById("catalogoEditorTitulo")?.textContent ||
    "";
  if (!id) return;
  desactivarProductoCatalogo(id, nombre).then(() => volverListaCatalogo());
}

function bindSubidaColorFila(fila) {
  const input = fila.querySelector(".catalogo-color-file");
  if (input && !input.dataset.bound) {
    input.dataset.bound = "1";
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const data = await apiSubirImagenCatalogo(file);
        fila.querySelector(".catalogo-color-ruta").value = data.ruta;
        refrescarVistaColorFila(fila);
        mostrarToast("Muestra de color subida");
      } catch (e) {
        mostrarToast(e.message, true);
      } finally {
        input.value = "";
      }
    });
  }
  fila.querySelector("[data-quitar-color]")?.addEventListener("click", () => {
    fila.remove();
    if (!document.querySelector(".catalogo-color-fila")) {
      renderCatalogoColores([{ codigo: "", imagen: "", hex: "", etiqueta: "" }]);
    }
  });
}

function hexValidoInputColor(v) {
  const s = String(v || "").trim();
  if (/^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})$/.test(s)) return s;
  return "#bdbdbd";
}

function syncOpcionesColorFila(fila) {
  const tienePng = !!fila.querySelector(".catalogo-color-ruta")?.value.trim();
  const btn = fila.querySelector(".catalogo-color-limpiar-img");
  const ley = fila.querySelector(".catalogo-color-picker-leyenda");
  if (btn) btn.hidden = !tienePng;
  if (ley) ley.hidden = tienePng;
}

function bindHexPreviewFila(fila) {
  if (fila.dataset.hexPreviewBound) return;
  fila.dataset.hexPreviewBound = "1";
  const upd = (e) => {
    if (!e.target.classList?.contains("catalogo-color-hex")) return;
    const swatch = fila.querySelector(".catalogo-color-swatch");
    if (swatch) swatch.style.background = hexValidoInputColor(e.target.value);
  };
  fila.addEventListener("input", upd);
  fila.addEventListener("change", upd);
}

function refrescarVistaColorFila(fila) {
  if (!fila) return;
  const rutaEl = fila.querySelector(".catalogo-color-ruta");
  const hexEl = fila.querySelector(".catalogo-color-hex");
  const vista = fila.querySelector(".catalogo-color-vista");
  const wrap = fila.querySelector(".catalogo-color-vista-wrap");
  if (!vista || !hexEl) return;
  const ruta = rutaEl?.value.trim() || "";
  const hex = hexValidoInputColor(hexEl.value);
  hexEl.value = hex;

  if (ruta) {
    hexEl.hidden = true;
    wrap?.classList.add("catalogo-color-vista-wrap--png");
    vista.innerHTML = `<img src="${escAttrCatalogo(ruta)}" alt="" class="catalogo-color-preview" title="Muestra PNG (como en la web)">`;
  } else {
    hexEl.hidden = false;
    wrap?.classList.remove("catalogo-color-vista-wrap--png");
    vista.innerHTML = `<span class="catalogo-color-swatch" style="background:${hex}" aria-hidden="true"></span>`;
    bindHexPreviewFila(fila);
  }
  syncOpcionesColorFila(fila);
}

function crearFilaColorCatalogo(item) {
  const c = item || { codigo: "", imagen: "", hex: "#bdbdbd", etiqueta: "" };
  const div = document.createElement("div");
  div.className = "catalogo-color-fila";
  const hexInput = hexValidoInputColor(c.hex);
  div.innerHTML = `
    <div class="catalogo-color-cuerpo">
      <label class="catalogo-color-label">Código de artículo</label>
      <input type="text" class="catalogo-color-codigo" value="${escAttrCatalogo(c.codigo)}" placeholder="Ej. 23038">
      <label class="catalogo-color-label">Nombre del color (opcional, alt de la imagen)</label>
      <input type="text" class="catalogo-color-etiqueta" value="${escAttrCatalogo(c.etiqueta)}" placeholder="Cromo, negro…">
      <div class="catalogo-color-opciones">
        <div class="catalogo-color-vista-wrap" title="Así se verá el círculo en la ficha">
          <input type="color" class="catalogo-color-hex" value="${hexInput}" aria-label="Color del círculo en la web">
          <div class="catalogo-color-vista"></div>
        </div>
        <label class="btn btn-secondary btn-sm catalogo-btn-subir"><i class="fa fa-upload"></i> PNG de muestra
          <input type="file" accept="image/*" hidden class="catalogo-color-file">
        </label>
        <span class="catalogo-color-o">o</span>
        <span class="catalogo-color-picker-leyenda">tocá el círculo para elegir color</span>
        <button type="button" class="btn btn-secondary btn-sm catalogo-color-limpiar-img" title="Volver al color plano, sin PNG" hidden>Sin PNG</button>
        <button type="button" class="btn btn-secondary btn-sm" data-quitar-color title="Quitar fila">Eliminar</button>
      </div>
      <input type="hidden" class="catalogo-color-ruta" value="${escAttrCatalogo(c.imagen)}">
    </div>`;
  div.querySelector(".catalogo-color-limpiar-img")?.addEventListener("click", () => {
    const rutaEl = div.querySelector(".catalogo-color-ruta");
    if (rutaEl) rutaEl.value = "";
    refrescarVistaColorFila(div);
  });
  bindHexPreviewFila(div);
  refrescarVistaColorFila(div);
  bindSubidaColorFila(div);
  return div;
}

function renderCatalogoColores(colores) {
  const cont = document.getElementById("catalogoColoresLista");
  if (!cont) return;
  const list = colores?.length ? colores : [{ codigo: "", imagen: "", hex: "#bdbdbd", etiqueta: "" }];
  cont.innerHTML = "";
  list.forEach((item) => cont.appendChild(crearFilaColorCatalogo(item)));
}

function leerColoresForm() {
  return [...document.querySelectorAll(".catalogo-color-fila")]
    .map((fila) => ({
      codigo: fila.querySelector(".catalogo-color-codigo")?.value.trim() || "",
      etiqueta: fila.querySelector(".catalogo-color-etiqueta")?.value.trim() || "",
      hex: fila.querySelector(".catalogo-color-hex")?.value.trim() || "",
      imagen: fila.querySelector(".catalogo-color-ruta")?.value.trim() || ""
    }))
    .filter((c) => c.codigo);
}

function toggleCatalogoSinColores() {
  const sin = document.getElementById("catalogoSinColores")?.checked;
  const wrap = document.getElementById("catalogoColoresWrap");
  if (wrap) wrap.style.display = sin ? "none" : "block";
}

function volverListaCatalogo(actualizarTitulo) {
  const lista = document.getElementById("catalogoVistaLista");
  const editor = document.getElementById("catalogoVistaEditor");
  if (lista) lista.hidden = false;
  if (editor) editor.hidden = true;
  if (actualizarTitulo !== false) {
    const titulo = document.getElementById("tituloSeccion");
    if (titulo) titulo.textContent = "Catálogo";
  }
}

async function abrirEditarCatalogo(id) {
  try {
    const pid = Number(id);
    let p = productosCatalogoCache.find((x) => Number(x.id) === pid);
    if (!p) {
      try {
        p = await apiGet("/catalogo-productos/" + pid);
      } catch (_) {
        p = null;
      }
    }
    if (!p) {
      mostrarToast("Producto no encontrado. Buscá por nombre o slug en el listado.", true);
      return;
    }

    const editor = document.getElementById("catalogoVistaEditor");
    const lista = document.getElementById("catalogoVistaLista");
    if (!editor || !lista) {
      mostrarToast("Actualizá crm-admin.html (Ctrl+F5).", true);
      return;
    }

    const setVal = (elId, val) => {
      const el = document.getElementById(elId);
      if (el) el.value = val;
    };

    setVal("catalogoProductoId", p.id);
    setVal("catalogoNombre", p.nombre || "");
    const grillaInp = document.getElementById("catalogoNombreGrilla");
    const grillaSugerida = etiquetaGrillaDesdeNombre(p.nombre);
    const grillaGuardada =
      (p.nombre_grilla && String(p.nombre_grilla).trim()) || grillaSugerida;
    if (grillaInp) {
      const custom =
        p.nombre_grilla &&
        String(p.nombre_grilla).trim() &&
        String(p.nombre_grilla).trim().toLowerCase() !== grillaSugerida.toLowerCase();
      if (custom) grillaInp.dataset.manual = "1";
      else delete grillaInp.dataset.manual;
    }
    setVal("catalogoNombreGrilla", grillaGuardada);
    bindSyncNombreGrillaCatalogo();
    renderCatalogoImagenPortada(p.imagen_portada || "");
    bindCatalogoImagenPortadaUpload();
    actualizarEnlaceListadoCatalogo(p.categoria_id);
    setVal("catalogoCategoriaId", p.categoria_id || "");
    setVal("catalogoPublicado", p.publicado ? "1" : "0");
    setVal("catalogoSubtitulo", p.subtitulo || "");

    renderCatalogoCaracteristicas(parseCaracteristicasProducto(p));

    setVal(
      "catalogoDescripcion",
      normalizarTextoDescripcionCrm(p.descripcion_texto || p.descripcion_html || "")
    );
    renderCatalogoGaleriaFicha(p.imagenes || []);

    const chkSin = document.getElementById("catalogoSinColores");
    if (chkSin) chkSin.checked = !!p.sin_colores;
    renderCatalogoColores(p.colores || []);
    toggleCatalogoSinColores();

    const chkNov = document.getElementById("catalogoHomeNovedades");
    const chkIdeasHero = document.getElementById("catalogoHomeIdeasHero");
    const chkIdeas = document.getElementById("catalogoHomeIdeas");
    const chkNuevos = document.getElementById("catalogoHomeNuevos");
    if (chkNov) chkNov.checked = !!p.home_novedades;
    if (chkIdeasHero) chkIdeasHero.checked = !!p.home_ideas_hero;
    if (chkIdeas) chkIdeas.checked = !!p.home_ideas;
    if (chkNuevos) chkNuevos.checked = !!p.home_nuevos;
    setVal("catalogoHomeNovedadesOrden", String(p.home_novedades_orden ?? 0));
    setVal("catalogoHomeIdeasHeroOrden", String(p.home_ideas_hero_orden ?? 0));
    setVal("catalogoHomeIdeasOrden", String(p.home_ideas_orden ?? 0));
    setVal("catalogoHomeIdeasLead", p.home_ideas_lead || "");
    setVal("catalogoHomeNuevosOrden", String(p.home_nuevos_orden ?? 0));
    setVal("catalogoHomeNovedadesLead", p.home_novedades_lead || "");
    renderCatalogoHomeBanner(p.home_novedades_banner || "");
    bindCatalogoHomeBannerUpload();

    const link = document.getElementById("catalogoLinkWeb");
    if (link) {
      link.href = urlFichaProducto(p);
      link.hidden = false;
    }

    const tit = document.getElementById("catalogoEditorTitulo");
    const sub = document.getElementById("catalogoEditorSubtitulo");
    if (tit) tit.textContent = p.nombre || "Producto";
    if (sub) sub.textContent = p.categoria_nombre || "";

    if (!mostrarVistaEditorCatalogo("Editar producto")) return;
    setCatalogoEditorModo("edit", p);
    bindSyncTitulosEditorCatalogo();
  } catch (err) {
    console.error("abrirEditarCatalogo", err);
    mostrarToast("No se pudo abrir el editor: " + (err.message || err), true);
  }
}

function cerrarModalCatalogo() {
  volverListaCatalogo();
}

function homeVitrinaFieldsFromForm() {
  const bannerRaw = document.getElementById("catalogoHomeBannerRuta")?.value.trim();
  return {
    home_novedades: !!document.getElementById("catalogoHomeNovedades")?.checked,
    home_novedades_orden: parseInt(document.getElementById("catalogoHomeNovedadesOrden")?.value, 10) || 0,
    home_novedades_lead:
      document.getElementById("catalogoHomeNovedadesLead")?.value.trim() || null,
    home_novedades_banner: bannerRaw === "" ? null : bannerRaw,
    home_ideas_hero: !!document.getElementById("catalogoHomeIdeasHero")?.checked,
    home_ideas_hero_orden: parseInt(document.getElementById("catalogoHomeIdeasHeroOrden")?.value, 10) || 0,
    home_ideas_lead: document.getElementById("catalogoHomeIdeasLead")?.value.trim() || null,
    home_ideas: !!document.getElementById("catalogoHomeIdeas")?.checked,
    home_ideas_orden: parseInt(document.getElementById("catalogoHomeIdeasOrden")?.value, 10) || 0,
    home_nuevos: !!document.getElementById("catalogoHomeNuevos")?.checked,
    home_nuevos_orden: parseInt(document.getElementById("catalogoHomeNuevosOrden")?.value, 10) || 0,
  };
}

function renderCatalogoHomeBanner(ruta) {
  const prev = document.getElementById("catalogoHomeBannerPreview");
  const inp = document.getElementById("catalogoHomeBannerRuta");
  if (inp) inp.value = ruta || "";
  if (!prev) return;
  prev.innerHTML = ruta
    ? `<img src="${escAttrCatalogo(ruta)}" alt="" class="catalogo-imagen-preview catalogo-home-banner-img">`
    : `<div class="catalogo-imagen-vacio"><i class="fa fa-panorama"></i></div>`;
}

function bindCatalogoHomeBannerUpload() {
  const input = document.getElementById("catalogoHomeBannerFile");
  if (!input || input.dataset.bound) return;
  input.dataset.bound = "1";
  input.addEventListener("change", async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const data = await apiSubirHomeBanner(file);
      renderCatalogoHomeBanner(data.ruta);
      mostrarToast("Banner subido — guardá el producto para aplicarlo en el home");
    } catch (e) {
      mostrarToast(e.message, true);
    } finally {
      input.value = "";
    }
  });

  const btnQuitar = document.getElementById("btnQuitarHomeBanner");
  if (btnQuitar && !btnQuitar.dataset.bound) {
    btnQuitar.dataset.bound = "1";
    btnQuitar.addEventListener("click", () => {
      renderCatalogoHomeBanner("");
      mostrarToast("Banner quitado (guardá para aplicar)");
    });
  }
}

async function guardarCatalogoProducto(ev) {
  ev.preventDefault();
  const id = (document.getElementById("catalogoProductoId")?.value || "").trim();
  const esAlta = !id;
  const sinColores = document.getElementById("catalogoSinColores")?.checked;
  const desc = normalizarTextoDescripcionCrm(
    document.getElementById("catalogoDescripcion").value || ""
  );
  let colores = sinColores ? [] : leerColoresForm();
  if (!sinColores && !colores.length) {
    mostrarToast("Agregá al menos un color con su código, o marcá «sin colores».", true);
    return;
  }

  const grillaInp = document.getElementById("catalogoNombreGrilla");
  const nombreGrillaRaw = grillaInp?.value.trim();
  const nombreProducto = document.getElementById("catalogoNombre").value.trim();
  if (!nombreProducto) {
    mostrarToast("El nombre del producto es obligatorio.", true);
    return;
  }
  let nombreGrilla = nombreGrillaRaw === "" ? null : nombreGrillaRaw;
  if (grillaInp?.dataset.manual !== "1") {
    nombreGrilla = etiquetaGrillaDesdeNombre(nombreProducto) || nombreGrilla;
  }
  const imagenPortadaRaw = document.getElementById("catalogoImagenPortadaRuta")?.value.trim();
  const imagenPortada = imagenPortadaRaw === "" ? null : imagenPortadaRaw;

  const body = {
    nombre: nombreProducto,
    nombre_grilla: nombreGrilla,
    imagen_portada: imagenPortada,
    categoria_id: parseInt(document.getElementById("catalogoCategoriaId").value, 10),
    publicado: document.getElementById("catalogoPublicado").value === "1",
    subtitulo: document.getElementById("catalogoSubtitulo").value.trim() || null,
    caracteristicas_list: leerCaracteristicasForm(),
    descripcion_texto: desc || null,
    descripcion_html: desc || null,
    imagenes: leerImagenesForm(),
    colores,
    sin_colores: !!sinColores,
    ...homeVitrinaFieldsFromForm(),
  };

  if (esAlta) {
    const slugRaw = document.getElementById("catalogoSlug")?.value.trim() || nombreProducto;
    const slug = slugifyCatalogoNombre(slugRaw);
    if (!slug) {
      mostrarToast("Slug inválido. Usá letras, números y guiones.", true);
      return;
    }
    if (!body.imagenes?.length) {
      mostrarToast("Agregá al menos una foto del carrusel (cruda o fotomontaje).", true);
      return;
    }
    body.slug = slug;
  }

  try {
    const data = esAlta
      ? await apiPost("/catalogo-productos", body)
      : await apiPut("/catalogo-productos/" + id, body);
    const web = data.web || {};
    if (web.modo === "catalogo_dinamico") {
      const url = web.ficha_url ? " · Web: " + web.ficha_url : "";
      mostrarToast(
        (esAlta ? "Producto creado. " : "") + (web.mensaje || "Guardado en catálogo.") + url
      );
    } else if (data.publicacion_error) {
      mostrarToast("Guardado en base. " + data.publicacion_error, true);
    } else {
      mostrarToast("Guardado en catálogo.");
    }
    volverListaCatalogo();
    await cargarCatalogoProductos();
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

async function alternarPublicadoCatalogo(id, publicado, opts) {
  try {
    const body = { publicado: !!publicado };
    if (opts && opts.includeVitrinaFromForm) {
      Object.assign(body, homeVitrinaFieldsFromForm());
    }
    const data = await apiPut("/catalogo-productos/" + id, body);
    if (data.publicacion_error) {
      mostrarToast(data.publicacion_error, true);
    } else {
      mostrarToast(publicado ? "Publicado en el sitio" : "Oculto (salió de la grilla)");
    }
    await cargarCatalogoProductos();
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

async function desactivarProductoCatalogo(id, nombre) {
  if (!confirm(`¿Dar de baja "${nombre}"? Desaparecerá de la grilla en la web.`)) return;
  try {
    const data = await apiDelete("/catalogo-productos/" + id);
    if (data.publicacion_error) {
      mostrarToast("Baja en base. Grilla: " + data.publicacion_error, true);
    } else {
      mostrarToast("Baja aplicada y grilla actualizada");
    }
    await cargarCatalogoProductos();
    await cargarCategoriasCatalogo();
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

async function republicarGrillasCatalogo() {
  if (
    !confirm(
      "¿Sincronizar grillas con la base?\n\n" +
        "Las categorías con grilla dinámica (API) no se reescriben en HTML; " +
        "solo se actualizan las que siguen en modo estático."
    )
  ) {
    return;
  }
  try {
    const data = await apiPost("/catalogo-productos/publicar-grillas", {});
    const list = data.resultados || [];
    const din = list.filter((r) => r.modo === "dinamico").length;
    const ok = list.filter((r) => r.productos != null && !r.error).length;
    const err = list.filter((r) => r.error).length;
    let msg = "Grillas procesadas.";
    if (din) msg += ` ${din} dinámica(s) (solo BD/API).`;
    if (ok) msg += ` ${ok} estática(s) regenerada(s).`;
    if (err) msg += ` ${err} con error (ver consola).`;
    mostrarToast(msg, err > 0);
    console.log(data);
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

const buscarCatalogoEl = document.getElementById("buscarCatalogo");
if (buscarCatalogoEl) {
  buscarCatalogoEl.addEventListener("input", () => {
    clearTimeout(catalogoBuscarTimer);
    catalogoBuscarTimer = setTimeout(() => cargarCatalogoProductos({ resetPagina: true }), 350);
  });
}
const filtroCatCatalogo = document.getElementById("filtroCategoriaCatalogo");
if (filtroCatCatalogo) {
  filtroCatCatalogo.addEventListener("change", () => cargarCatalogoProductos({ resetPagina: true }));
}
const filtroPubCatalogo = document.getElementById("filtroPublicadoCatalogo");
if (filtroPubCatalogo) {
  filtroPubCatalogo.addEventListener("change", () => cargarCatalogoProductos({ resetPagina: true }));
}
document.getElementById("btnAgregarCaracteristica")?.addEventListener("click", () => {
  const cont = document.getElementById("catalogoCaracteristicasLista");
  if (!cont) return;
  const div = document.createElement("div");
  div.className = "catalogo-fila-input";
  const n = cont.querySelectorAll(".catalogo-caracteristica-input").length + 1;
  div.innerHTML = `
    <span class="catalogo-fila-num">${n}</span>
    <input type="text" class="catalogo-caracteristica-input" placeholder="Ej. 6000k">
    <button type="button" class="btn btn-secondary btn-sm catalogo-btn-quitar">&times;</button>`;
  div.querySelector(".catalogo-btn-quitar")?.addEventListener("click", () => {
    div.remove();
    actualizarPreviewCaracteristicas();
  });
  div.querySelector(".catalogo-caracteristica-input")?.addEventListener("input", actualizarPreviewCaracteristicas);
  cont.appendChild(div);
  actualizarPreviewCaracteristicas();
});

document.getElementById("btnAgregarImagenCrudaCatalogo")?.addEventListener("click", () => {
  const cont = document.getElementById(CATALOGO_LISTA_CRUDAS_ID);
  if (!cont) return;
  const n = cont.querySelectorAll(".catalogo-fila-imagen").length;
  cont.appendChild(crearFilaImagenCatalogo("", "cruda", n));
  renumerarFilasImagenCatalogo(cont);
});

document.getElementById("btnAgregarImagenFotomCatalogo")?.addEventListener("click", () => {
  const cont = document.getElementById(CATALOGO_LISTA_FOTOM_ID);
  if (!cont) return;
  const n = cont.querySelectorAll(".catalogo-fila-imagen").length;
  cont.appendChild(crearFilaImagenCatalogo("", "fotom", n));
  renumerarFilasImagenCatalogo(cont);
});

document.getElementById("btnAgregarColorCatalogo")?.addEventListener("click", () => {
  document.getElementById("catalogoColoresLista")?.appendChild(crearFilaColorCatalogo(null));
});

document.getElementById("catalogoSinColores")?.addEventListener("change", toggleCatalogoSinColores);

document.getElementById("btnVolverCatalogoLista")?.addEventListener("click", () => volverListaCatalogo());
document.getElementById("btnCatalogoEditorTogglePub")?.addEventListener("click", () => {
  catalogoEditorTogglePublicado();
});
document.getElementById("btnCatalogoEditorBaja")?.addEventListener("click", () => {
  catalogoEditorDarDeBaja();
});
const btnPubGrillas = document.getElementById("btnPublicarGrillasCatalogo");
if (btnPubGrillas && esGerente) {
  btnPubGrillas.style.display = "";
  btnPubGrillas.addEventListener("click", republicarGrillasCatalogo);
}
const btnNuevoProductoCatalogo = document.getElementById("btnNuevoProductoCatalogo");
if (btnNuevoProductoCatalogo && esGerente) {
  btnNuevoProductoCatalogo.style.display = "";
  btnNuevoProductoCatalogo.addEventListener("click", () => abrirNuevoCatalogo());
}

/* ——— Próximamente (vitrina web) ——— */
function escHtmlProx(s) {
  return escaparHtml(s);
}
function escAttrProx(s) {
  return escaparHtml(s).replace(/"/g, "&quot;");
}

function volverListaProximamente(actualizar) {
  const lista = document.getElementById("proximamenteVistaLista");
  const editor = document.getElementById("proximamenteVistaEditor");
  if (lista) lista.hidden = false;
  if (editor) editor.hidden = true;
  if (actualizar !== false) cargarProximamenteItems();
}

let proxCrmItemsAll = [];
let proxCrmPage = 1;
const PROX_CRM_PAGE_SIZE = 6;
let proxCrmToolbarBound = false;

function htmlProximamenteCard(p) {
  const pub = p.publicado;
  const accionesAdmin = esGerente
    ? `<button type="button" class="btn btn-secondary btn-sm" data-editar-prox-id="${p.id}">Editar</button>
          <button type="button" class="btn btn-secondary btn-sm" data-toggle-prox-pub="${p.id}" data-toggle-prox-val="${pub ? 0 : 1}">${pub ? "Ocultar" : "Publicar"}</button>
          <button type="button" class="btn btn-danger btn-sm" data-baja-prox-id="${p.id}">Baja</button>`
    : "";
  return `
    <article class="catalogo-producto-card proxim-crm-card ${pub ? "is-publicado" : "is-oculto"}">
      <div class="proxim-crm-card-media">
        <img src="${escAttrProx(p.imagen)}" alt="" class="proxim-crm-thumb">
        <span class="proxim-crm-estado ${pub ? "proxim-crm-estado--pub" : "proxim-crm-estado--oculto"}">${pub ? "En web" : "Borrador"}</span>
      </div>
      <div class="catalogo-producto-card-body proxim-crm-card-body">
        <p class="catalogo-producto-categoria">${escHtmlProx(p.categoria_etiqueta || "Sin categoría")}</p>
        <h3 class="catalogo-producto-nombre">${escHtmlProx(p.titulo)}</h3>
        <p class="proxim-crm-stats"><span class="proxim-crm-stat proxim-crm-stat--likes"><i class="fa fa-heart"></i> ${p.likes_count || 0}</span><span class="proxim-crm-stat proxim-crm-stat--consultas"><i class="fa fa-inbox"></i> ${p.consultas_count || 0}</span></p>
      </div>
      <div class="catalogo-producto-card-acciones proxim-crm-card-acciones">${accionesAdmin}</div>
    </article>`;
}

function proxCrmFiltrados() {
  const q = (document.getElementById("proximamenteBuscar")?.value || "").trim().toLowerCase();
  const f = document.getElementById("proximamenteFiltroPub")?.value || "todos";
  return proxCrmItemsAll.filter((p) => {
    if (f === "pub" && !p.publicado) return false;
    if (f === "borrador" && p.publicado) return false;
    if (!q) return true;
    const hay = [p.titulo, p.subtitulo, p.categoria_etiqueta].filter(Boolean).join(" ").toLowerCase();
    return hay.includes(q);
  });
}

function bindProximamenteListaAcciones(cont) {
  cont.querySelectorAll("[data-editar-prox-id]").forEach((btn) => {
    btn.addEventListener("click", () => abrirEditarProximamente(btn.getAttribute("data-editar-prox-id")));
  });
  cont.querySelectorAll("[data-toggle-prox-pub]").forEach((btn) => {
    btn.addEventListener("click", () =>
      alternarPublicadoProximamente(btn.getAttribute("data-toggle-prox-pub"), btn.getAttribute("data-toggle-prox-val") === "1")
    );
  });
  cont.querySelectorAll("[data-baja-prox-id]").forEach((btn) => {
    btn.addEventListener("click", () => darDeBajaProximamente(btn.getAttribute("data-baja-prox-id")));
  });
}

function renderProximamentePager(totalFiltrados) {
  const pager = document.getElementById("proximamentePager");
  if (!pager) return;
  const totalPages = Math.max(1, Math.ceil(totalFiltrados / PROX_CRM_PAGE_SIZE));
  if (proxCrmPage > totalPages) proxCrmPage = totalPages;
  if (totalFiltrados <= PROX_CRM_PAGE_SIZE) {
    pager.hidden = true;
    pager.innerHTML = "";
    return;
  }
  pager.hidden = false;
  pager.innerHTML = `
    <button type="button" class="btn btn-secondary btn-sm" data-prox-page="prev" ${proxCrmPage <= 1 ? "disabled" : ""}><i class="fa fa-chevron-left"></i> Anterior</button>
    <span class="proxim-crm-pager-info">Página ${proxCrmPage} de ${totalPages} · ${totalFiltrados} ítems</span>
    <button type="button" class="btn btn-secondary btn-sm" data-prox-page="next" ${proxCrmPage >= totalPages ? "disabled" : ""}>Siguiente <i class="fa fa-chevron-right"></i></button>`;
  pager.querySelector("[data-prox-page=prev]")?.addEventListener("click", () => {
    if (proxCrmPage > 1) {
      proxCrmPage -= 1;
      pintarProximamenteLista();
    }
  });
  pager.querySelector("[data-prox-page=next]")?.addEventListener("click", () => {
    const tp = Math.max(1, Math.ceil(proxCrmFiltrados().length / PROX_CRM_PAGE_SIZE));
    if (proxCrmPage < tp) {
      proxCrmPage += 1;
      pintarProximamenteLista();
    }
  });
}

function pintarProximamenteLista() {
  const cont = document.getElementById("proximamenteLista");
  const resumen = document.getElementById("proximamenteResumen");
  const toolbar = document.getElementById("proximamenteToolbar");
  if (!cont) return;

  const filtrados = proxCrmFiltrados();
  if (resumen) {
    const total = proxCrmItemsAll.length;
    resumen.textContent = total
      ? `${total} ítem${total !== 1 ? "s" : ""} activo${total !== 1 ? "s" : ""}${filtrados.length !== total ? ` · mostrando ${filtrados.length} con filtro` : ""}`
      : "Todavía no hay ítems. Creá el primero para la vitrina.";
  }
  if (toolbar) toolbar.hidden = !proxCrmItemsAll.length;

  if (!filtrados.length) {
    cont.innerHTML =
      "<p class='catalogo-listado-vacio'><i class='fa fa-search'></i> Ningún ítem coincide con la búsqueda o filtro.</p>";
    renderProximamentePager(0);
    return;
  }

  const start = (proxCrmPage - 1) * PROX_CRM_PAGE_SIZE;
  const pagina = filtrados.slice(start, start + PROX_CRM_PAGE_SIZE);
  cont.innerHTML = pagina.map(htmlProximamenteCard).join("");
  bindProximamenteListaAcciones(cont);
  renderProximamentePager(filtrados.length);
}

function ensureProximamenteToolbar() {
  if (proxCrmToolbarBound) return;
  proxCrmToolbarBound = true;
  const onFilter = () => {
    proxCrmPage = 1;
    pintarProximamenteLista();
  };
  document.getElementById("proximamenteBuscar")?.addEventListener("input", onFilter);
  document.getElementById("proximamenteFiltroPub")?.addEventListener("change", onFilter);
}

async function cargarProximamenteItems() {
  const cont = document.getElementById("proximamenteLista");
  if (!cont) return;
  cont.innerHTML = "<p class='catalogo-listado-vacio'><i class='fa fa-circle-notch fa-spin'></i> Cargando…</p>";
  try {
    proxCrmItemsAll = await apiGet("/proximamente-items");
    proxCrmPage = 1;
    ensureProximamenteToolbar();
    if (!proxCrmItemsAll.length) {
      document.getElementById("proximamenteToolbar")?.setAttribute("hidden", "");
      document.getElementById("proximamenteResumen").textContent =
        "Todavía no hay ítems. Creá el primero para la vitrina.";
      cont.innerHTML =
        "<p class='catalogo-listado-vacio'><i class='fa fa-hourglass-half'></i> Sin ítems en Próximamente.</p>";
      renderProximamentePager(0);
      return;
    }
    pintarProximamenteLista();
  } catch (e) {
    cont.innerHTML = `<p class='catalogo-listado-vacio'>${escaparHtml(e.message)}</p>`;
  }
}

function setProximamentePreview(ruta) {
  const wrap = document.getElementById("proximamentePreviewWrap");
  const hidden = document.getElementById("proximamenteImagen");
  if (hidden) hidden.value = ruta || "";
  if (!wrap) return;
  wrap.innerHTML = ruta
    ? `<img src="${escAttrProx(ruta)}" alt="" class="catalogo-imagen-preview">`
    : `<div class="catalogo-imagen-vacio"><i class="fa fa-image"></i></div>`;
}

function setProximamenteHoverPreview(ruta) {
  const wrap = document.getElementById("proximamenteHoverPreviewWrap");
  const hidden = document.getElementById("proximamenteImagenHover");
  if (hidden) hidden.value = ruta || "";
  if (!wrap) return;
  wrap.innerHTML = ruta
    ? `<img src="${escAttrProx(ruta)}" alt="" class="catalogo-imagen-preview">`
    : `<div class="catalogo-imagen-vacio"><i class="fa fa-images"></i></div>`;
}

function abrirNuevoProximamente() {
  if (!esGerente) {
    mostrarToast("Solo administradores pueden crear ítems.", true);
    return;
  }
  document.getElementById("proximamenteVistaLista").hidden = true;
  document.getElementById("proximamenteVistaEditor").hidden = false;
  document.getElementById("proximamenteItemId").value = "";
  document.getElementById("proximamenteEditorTitulo").textContent = "Nuevo ítem Próximamente";
  document.getElementById("proximamenteOrden").value = "0";
  document.getElementById("proximamentePublicado").value = "1";
  document.getElementById("proximamenteCategoria").value = "";
  document.getElementById("proximamenteTitulo").value = "";
  document.getElementById("proximamenteSubtitulo").value = "";
  document.getElementById("proximamenteDescripcion").value = "";
  setProximamentePreview("");
  setProximamenteHoverPreview("");
  const btnBaja = document.getElementById("btnBajaProximamente");
  if (btnBaja) btnBaja.style.display = "none";
}

async function abrirEditarProximamente(id) {
  try {
    const p = await apiGet("/proximamente-items/" + id);
    document.getElementById("proximamenteVistaLista").hidden = true;
    document.getElementById("proximamenteVistaEditor").hidden = false;
    document.getElementById("proximamenteItemId").value = p.id;
    document.getElementById("proximamenteEditorTitulo").textContent = p.titulo;
    document.getElementById("proximamenteOrden").value = String(p.orden ?? 0);
    document.getElementById("proximamentePublicado").value = p.publicado ? "1" : "0";
    document.getElementById("proximamenteCategoria").value = p.categoria_etiqueta || "";
    document.getElementById("proximamenteTitulo").value = p.titulo || "";
    document.getElementById("proximamenteSubtitulo").value = p.subtitulo || "";
    document.getElementById("proximamenteDescripcion").value = p.descripcion || "";
    setProximamentePreview(p.imagen || "");
    setProximamenteHoverPreview(p.imagen_hover || "");
    const btnBaja = document.getElementById("btnBajaProximamente");
    if (btnBaja) btnBaja.style.display = esGerente ? "" : "none";
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

async function guardarProximamenteItem(e) {
  e.preventDefault();
  if (!esGerente) {
    mostrarToast("Solo administradores pueden guardar.", true);
    return;
  }
  const id = document.getElementById("proximamenteItemId").value.trim();
  const body = {
    titulo: document.getElementById("proximamenteTitulo").value.trim(),
    subtitulo: document.getElementById("proximamenteSubtitulo").value.trim(),
    descripcion: document.getElementById("proximamenteDescripcion").value.trim(),
    imagen: document.getElementById("proximamenteImagen").value.trim(),
    imagen_hover: document.getElementById("proximamenteImagenHover")?.value.trim() || null,
    categoria_etiqueta: document.getElementById("proximamenteCategoria").value.trim(),
    orden: parseInt(document.getElementById("proximamenteOrden").value, 10) || 0,
    publicado: document.getElementById("proximamentePublicado").value === "1"
  };
  if (!body.titulo || !body.imagen) {
    mostrarToast("Título e imagen son obligatorios.", true);
    return;
  }
  const btn = document.getElementById("btnGuardarProximamente");
  if (btn) btn.disabled = true;
  try {
    if (id) {
      await apiPut("/proximamente-items/" + id, body);
      mostrarToast("Ítem actualizado");
    } else {
      await apiPost("/proximamente-items", body);
      mostrarToast("Ítem creado y publicado");
    }
    volverListaProximamente(true);
  } catch (err) {
    mostrarToast(err.message, true);
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function alternarPublicadoProximamente(id, publicar) {
  if (!esGerente) return;
  try {
    await apiPut("/proximamente-items/" + id, { publicado: !!publicar });
    mostrarToast(publicar ? "Publicado en web" : "Oculto de la web");
    cargarProximamenteItems();
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

async function darDeBajaProximamente(id) {
  if (!esGerente || !confirm("¿Dar de baja este ítem de Próximamente?")) return;
  try {
    await apiDelete("/proximamente-items/" + id);
    mostrarToast("Ítem dado de baja");
    volverListaProximamente(true);
  } catch (e) {
    mostrarToast(e.message, true);
  }
}

document.getElementById("btnVolverProximamenteLista")?.addEventListener("click", () => volverListaProximamente());
document.getElementById("btnBajaProximamente")?.addEventListener("click", () => {
  const id = document.getElementById("proximamenteItemId").value;
  if (id) darDeBajaProximamente(id);
});
document.getElementById("proximamenteImagenFile")?.addEventListener("change", async (ev) => {
  const file = ev.target.files?.[0];
  if (!file) return;
  try {
    const data = await apiSubirImagenCatalogo(file);
    setProximamentePreview(data.ruta);
    mostrarToast("Imagen subida");
  } catch (e) {
    mostrarToast(e.message, true);
  } finally {
    ev.target.value = "";
  }
});
document.getElementById("proximamenteImagenHoverFile")?.addEventListener("change", async (ev) => {
  const file = ev.target.files?.[0];
  if (!file) return;
  try {
    const data = await apiSubirImagenCatalogo(file);
    setProximamenteHoverPreview(data.ruta);
    mostrarToast("Fotomontaje subido");
  } catch (e) {
    mostrarToast(e.message, true);
  } finally {
    ev.target.value = "";
  }
});
const btnNuevoProximamente = document.getElementById("btnNuevoProximamente");
if (btnNuevoProximamente && esGerente) {
  btnNuevoProximamente.style.display = "";
  btnNuevoProximamente.addEventListener("click", () => abrirNuevoProximamente());
}

cargarEmpleados().then(() => {
  cargarTablaEmpleados();
});
actualizarFechaHeader();
if (esGerente) {
  cargarCalendarioComercial();
  cargarMarketing().finally(() => cargarAvisoMarketingDelDia());
} else {
  cambiarTabMarketing("oportunidades");
  cargarCalendarioComercial();
  cargarMarketing().finally(() => cargarAvisoMarketingDelDia());
}
setTimeout(() => cargarAvisoMarketingDelDia(), 1200);
cargarDashboard();
cargarConsultas();
cargarRubrosClientes().then(() => cargarClientes());

sincronizarRequeridosClienteMostrador();
document.getElementById("btnAltaClienteMostrador")?.addEventListener("click", () => abrirAltaClienteMostrador());
document.getElementById("btnNuevaConsultaMostrador")?.addEventListener("click", () => abrirNuevaConsultaMostrador());
document.getElementById("buscarClienteNuevaConsulta")?.addEventListener("input", () => {
  clearTimeout(buscarClienteConsultaTimer);
  buscarClienteConsultaTimer = setTimeout(buscarClientesParaNuevaConsulta, 280);
});

window.abrirAltaClienteMostrador = abrirAltaClienteMostrador;
window.abrirAltaClienteDesdeConsulta = abrirAltaClienteDesdeConsulta;
window.cerrarModalAltaCliente = cerrarModalAltaCliente;
window.guardarAltaClienteMostrador = guardarAltaClienteMostrador;
window.abrirNuevaConsultaMostrador = abrirNuevaConsultaMostrador;
window.cerrarModalNuevaConsulta = cerrarModalNuevaConsulta;
window.guardarNuevaConsultaMostrador = guardarNuevaConsultaMostrador;
window.seleccionarClienteNuevaConsulta = seleccionarClienteNuevaConsulta;

window.abrirEditarCatalogo = abrirEditarCatalogo;
window.abrirNuevoCatalogo = abrirNuevoCatalogo;
window.volverListaCatalogo = volverListaCatalogo;
window.cerrarModalCatalogo = cerrarModalCatalogo;
window.guardarCatalogoProducto = guardarCatalogoProducto;
window.alternarPublicadoCatalogo = alternarPublicadoCatalogo;
window.desactivarProductoCatalogo = desactivarProductoCatalogo;
window.guardarProximamenteItem = guardarProximamenteItem;
window.cerrarModalMarketingDelDia = cerrarModalMarketingDelDia;
window.irAMarketingOportunidades = irAMarketingOportunidades;
window.subirArchivosPlantilla = subirArchivosPlantilla;
window.subirArchivosDiaEspecial = subirArchivosDiaEspecial;
window.reabrirModalMarketingDelDia = reabrirModalMarketingDelDia;
