import { useEffect } from 'react';
import L from 'leaflet';
import { useMap } from 'react-leaflet';
import { bloquesPresentes, leerCapa } from './almacenMapas';
import { leerBloque, obtenerCapacidad, segmentoHasta, suscribirCambiosMapas } from './contextoMapas';
import { guardarLimitesParaMapa } from './descargaMapasApi';
import { coordenadasVia } from './formatoBloque';
import { ZOOM_REJILLA } from './tipos';
import type { CaracteristicaBloque } from './tipos';

export type CoberturaReferencia = 'completa' | 'parcial' | 'nula' | 'acercar' | 'incompleta' | 'error';
const PANE = 'referencia-frijol';
const TAM_CELDA = 256;
const ATRIBUCION = 'Fuente: INEGI · Información transformada por SIMAC. ';
const MAX_VIAS = 4000;
const MAX_ETIQUETAS = 80;

function celda(map: L.Map, punto: L.LatLngExpression): string {
  const pixel = map.project(punto, ZOOM_REJILLA).divideBy(TAM_CELDA).floor();
  return `${pixel.x}/${pixel.y}`;
}

function viasVisibles(elementos: CaracteristicaBloque[], zoom: number) {
  return elementos.filter(f => f.k !== 'v' || f.c === 1 || (f.c === 2 && zoom >= 12) || (f.c === 3 && zoom >= 15));
}

export default function CapaReferenciaOffline({ enLinea, visible, alCambiar }: {
  enLinea: boolean;
  visible: boolean;
  alCambiar: (cobertura: CoberturaReferencia) => void;
}) {
  const map = useMap();
  useEffect(() => {
    const contenedor = map.getContainer();
    const pane = map.getPane(PANE) ?? map.createPane(PANE);
    pane.style.zIndex = '350'; // Sobre teselas (200), debajo de parcelas y dibujo (400).
    pane.style.pointerEvents = 'none';
    const renderer = L.canvas({ pane: PANE, padding: 0.25 });
    const capa = L.layerGroup().addTo(map);
    const control = new AbortController();
    let revision = 0;
    let cuadro = 0;
    let atribuido = false;
    function reportar(cobertura: CoberturaReferencia, vias = 0, localidades = 0, limites = 0) {
      contenedor.dataset.cobertura = cobertura;
      contenedor.dataset.refVias = String(vias);
      contenedor.dataset.refLocalidades = String(localidades);
      contenedor.dataset.refLimites = String(limites);
      alCambiar(cobertura);
      const mostrar = vias + localidades + limites > 0;
      if (mostrar !== atribuido) {
        if (mostrar) map.attributionControl?.addAttribution(ATRIBUCION);
        else map.attributionControl?.removeAttribution(ATRIBUCION);
        atribuido = mostrar;
      }
    }

    async function dibujar(turno: number) {
      const zoom = map.getZoom();
      const segmento = segmentoHasta(zoom);
      if (!visible || segmento < 0) {
        capa.clearLayers();
        reportar(segmento < 0 ? 'acercar' : 'nula');
        return;
      }
      const cap = await obtenerCapacidad();
      if (turno !== revision) return;
      if (!cap?.celdas.size) { capa.clearLayers(); reportar('nula'); return; }
      const vista = map.getBounds();
      const superior = map.project(vista.getNorthWest(), ZOOM_REJILLA).divideBy(TAM_CELDA).floor();
      const inferior = map.project(vista.getSouthEast(), ZOOM_REJILLA).divideBy(TAM_CELDA).floor();
      const claves = new Map<string, string>();
      for (let x = superior.x; x <= inferior.x; x++) {
        for (let y = superior.y; y <= inferior.y; y++) {
          const c = `${x}/${y}`;
          const k = cap.celdas.get(c);
          if (k) claves.set(c, k);
        }
      }
      const presentes = await bloquesPresentes([...claves.values()]);
      if (turno !== revision) return;
      const danados = new Set<string>();
      const leer = async (hasta: number) => viasVisibles((await Promise.all([...presentes].map(async k => {
        try { return await leerBloque(cap, k, hasta); }
        catch { danados.add(k); return []; }
      }))).flat(), zoom);
      let nivel = segmento;
      let elementos = await leer(nivel);
      while (nivel > 0 && elementos.filter(f => f.k === 'v').length > MAX_VIAS) elementos = await leer(--nivel);
      const estados = new Set(cap.paquetes.filter(p => [...p.celdas.values()].some(k => presentes.has(k))).map(p => p.paquete.estado_id));
      const archivos = await Promise.all([...estados].map(estado => leerCapa(estado)));
      if (turno !== revision) return;
      capa.clearLayers();
      let vias = 0, localidades = 0, limites = 0;
      const opciones = { pane: PANE, renderer, interactive: false };
      const municipios = new Set(cap.municipios);
      for (const archivo of archivos) {
        for (const f of archivo?.geojson.features ?? []) {
          if (!municipios.has(String(f.properties?.municipio_id))) continue;
          const limite = L.geoJSON(f, { ...opciones, style: { ...opciones, color: '#047857', weight: 2, fill: false, dashArray: '6 4' } });
          if (limite.getBounds().isValid() && vista.intersects(limite.getBounds())) { capa.addLayer(limite); limites++; }
        }
      }
      const nombres = new Set<string>();
      const ocupadas = new Set<string>();
      for (const f of elementos) {
        if (f.k === 'v' && vias < MAX_VIAS) {
          const posiciones = coordenadasVia(f.g).map(([lon, lat]): L.LatLngTuple => [lat, lon]);
          if (posiciones.length < 2) continue;
          const via = L.polyline(posiciones, { ...opciones, smoothFactor: zoom < 13 ? 2 : 1,
            color: f.c === 1 ? '#b45309' : f.c === 2 ? '#374151' : '#78350f',
            weight: f.c === 1 ? (zoom >= 15 ? 4 : 2) : f.c === 2 ? 2 : 1, dashArray: f.c === 3 ? '4 4' : undefined });
          if (vista.intersects(via.getBounds())) { capa.addLayer(via); vias++; }
        } else if (f.k === 'l' && localidades < MAX_ETIQUETAS && !nombres.has(f.id)) {
          const punto: L.LatLngTuple = [f.p[1] / 1e5, f.p[0] / 1e5];
          if (!vista.contains(punto)) continue;
          const pixel = map.latLngToContainerPoint(punto);
          const casilla = `${Math.floor(pixel.x / 110)}/${Math.floor(pixel.y / 28)}`;
          if (ocupadas.has(casilla)) continue;
          ocupadas.add(casilla);
          nombres.add(f.id);
          capa.addLayer(L.circleMarker(punto, { ...opciones, radius: 3, color: '#1e3a8a', fillOpacity: 1 }));
          const etiqueta = document.createElement('span');
          etiqueta.className = 'whitespace-nowrap rounded bg-white/90 px-1 text-[11px] font-semibold text-slate-900';
          etiqueta.textContent = f.n;
          capa.addLayer(L.marker(punto, { pane: PANE, interactive: false, keyboard: false,
            icon: L.divIcon({ html: etiqueta, className: 'referencia-frijol-etiqueta', iconAnchor: [-5, 8] }) }));
          localidades++;
        }
      }
      let muestras = 0;
      for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) {
        const punto = map.containerPointToLatLng([map.getSize().x * (x + 0.5) / 8, map.getSize().y * (y + 0.5) / 8]);
        const k = claves.get(celda(map, punto));
        if (k && presentes.has(k) && !danados.has(k)) muestras++;
      }
      const cobertura = danados.size || presentes.size < claves.size ? 'incompleta'
        : muestras === 64 ? 'completa' : muestras > 0 || presentes.size ? 'parcial' : 'nula';
      reportar(cobertura, vias, localidades, limites);
    }

    function programar() {
      const turno = ++revision;
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(() => {
        void dibujar(turno).catch(() => {
          if (turno === revision) { capa.clearLayers(); reportar('error'); }
        });
      });
    }
    const actualizar = () => { capa.clearLayers(); programar(); };
    const cancelarSuscripcion = suscribirCambiosMapas(actualizar);
    map.on('moveend zoomend resize', programar);
    programar();
    if (enLinea) {
      // Los paquetes descargados antes de esta integración ya tienen bloques, pero pueden carecer de límites.
      void obtenerCapacidad().then(async cap => {
        for (const estado of cap?.estados ?? []) {
          control.signal.throwIfAborted();
          await guardarLimitesParaMapa(estado, control.signal);
        }
        if (!control.signal.aborted) programar();
      }).catch(() => { /* la referencia previamente guardada sigue disponible */ });
    }
    return () => {
      revision++;
      cancelAnimationFrame(cuadro);
      control.abort();
      cancelarSuscripcion();
      map.off('moveend zoomend resize', programar);
      capa.remove();
      renderer.remove();
      if (atribuido) map.attributionControl?.removeAttribution(ATRIBUCION);
      for (const k of ['cobertura', 'refVias', 'refLocalidades', 'refLimites']) delete contenedor.dataset[k];
    };
  }, [map, enLinea, visible, alCambiar]);
  return null;
}
