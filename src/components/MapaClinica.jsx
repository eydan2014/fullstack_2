import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";

const latitud = import.meta.env.VITE_NUTRIVIDA_MAPA_LAT?.trim();
const longitud = import.meta.env.VITE_NUTRIVIDA_MAPA_LNG?.trim();
const ubicacionConfigurada = Boolean(latitud && longitud)
  && Math.abs(Number(latitud)) <= 90
  && Math.abs(Number(longitud)) <= 180;
const coordenadas = ubicacionConfigurada
  ? [Number(latitud), Number(longitud)]
  : [-38.740012, -72.590169];
const lugar = ubicacionConfigurada
  ? import.meta.env.VITE_NUTRIVIDA_MAPA_DIRECCION?.trim() || "Clínica NutriVida, Temuco"
  : "Plaza de Armas de Temuco · datos de prueba";
const indicaciones = `https://www.google.com/maps/dir/?${new URLSearchParams({
  api: "1",
  destination: coordenadas.join(","),
})}`;

export default function MapaClinica() {
  const contenedor = useRef(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let vigente = true;
    let mapa;
    import("leaflet").then(({ default: L }) => {
      if (!vigente) return;
      mapa = L.map(contenedor.current, { scrollWheelZoom: false }).setView(coordenadas, 16);
      const capa = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      });
      const visibles = new Set();
      let fallo = false;
      capa.on("loading", () => { fallo = false; });
      capa.on("tileload", ({ tile }) => visibles.add(tile));
      capa.on("tileunload", ({ tile }) => visibles.delete(tile));
      capa.on("tileerror", () => { fallo = true; });
      capa.on("load", () => {
        if (vigente) setError(fallo && visibles.size === 0);
      });
      capa.addTo(mapa);

      const icono = L.divIcon({
        className: "pin-mapa-clinica",
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      });
      const texto = document.createElement("span");
      texto.textContent = lugar;
      L.marker(coordenadas, { icon: icono, title: lugar })
        .addTo(mapa)
        .bindPopup(texto);
    }).catch(() => {
      if (vigente) setError(true);
    });

    return () => {
      vigente = false;
      mapa?.remove();
    };
  }, []);

  return (
    <section className="panel mt-4" aria-labelledby="ubicacion-clinica">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div>
          <h2 id="ubicacion-clinica" className="h5 mb-1">Ubicación</h2>
          <p className="text-secondary mb-0">{lugar}</p>
        </div>
        <a className="btn btn-outline-primary" href={indicaciones} target="_blank" rel="noopener noreferrer">
          Cómo llegar
        </a>
      </div>
      {error && <p role="status">El mapa no pudo cargarse. Puedes usar «Cómo llegar».</p>}
      <div ref={contenedor} className="mapa-clinica" role="region" aria-label={`Mapa de ${lugar}`} hidden={error} />
    </section>
  );
}
