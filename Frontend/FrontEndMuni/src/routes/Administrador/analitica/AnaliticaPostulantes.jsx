import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { analyticsAPI } from "../../../services/api";
import { Tarjeta, Panel, Destacado, ListaRanking, Cargando } from "./comunes";
import { COLOR_DECISION, COLOR_TIEMPO, cantidad } from "./formato";

// Table columns; a click on the header sorts by it (the most first)
const COLUMNAS = [
  { key: "admisibles", label: "Admisibles" },
  { key: "no_admisibles", label: "No admisibles" },
  { key: "subsanaciones", label: "Subsanaciones" },
  { key: "enviadas", label: "Enviadas" },
  { key: "en_proceso", label: "En proceso" },
];

// "Postulantes" tab of the analytics: who has the most admisibles, rejections and subsanaciones (counts, not rates)
const AnaliticaPostulantes = ({ params }) => {
  const navigate = useNavigate();
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");
  const [orden, setOrden] = useState("admisibles");
  const clave = JSON.stringify(params);

  useEffect(() => {
    let vigente = true;
    setError("");
    analyticsAPI.getAnaliticaPostulantes(JSON.parse(clave))
      .then((d) => vigente && setDatos(d))
      .catch((err) => vigente && setError(err.response?.data?.error || "No se pudo cargar la analítica de postulantes."));
    return () => {
      vigente = false;
    };
  }, [clave]);

  if (error) return <p className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4 text-sm">{error}</p>;
  if (!datos) return <Cargando />;

  const { resumen, destacados, rankings, postulantes } = datos;
  const verFicha = (f) => navigate(`/admin/postulantes/${f.id}`);
  const filas = [...postulantes].sort((a, b) => b[orden] - a[orden] || b.admisibles - a.admisibles
    || a.nombre.localeCompare(b.nombre, "es"));

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Tarjeta titulo="Postulantes con envíos" valor={resumen.postulantes_con_envios}
          detalle={`${resumen.postulantes} con alguna postulación`} />
        <Tarjeta titulo="Admisibles" valor={resumen.admisibles} detalle="Postulaciones declaradas admisibles" />
        <Tarjeta titulo="No admisibles" valor={resumen.no_admisibles} detalle="Postulaciones rechazadas" />
        <Tarjeta titulo="Subsanaciones" valor={resumen.subsanaciones} detalle="Veces que se pidió corregir" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Destacado titulo="Más admisibles" fila={destacados.mas_admisibles} onElegir={verFicha}
          valor={(f) => cantidad(f.admisibles, "postulación admisible", "postulaciones admisibles")} />
        <Destacado titulo="Más rechazos" fila={destacados.mas_no_admisibles} onElegir={verFicha}
          valor={(f) => cantidad(f.no_admisibles, "postulación no admisible", "postulaciones no admisibles")} />
        <Destacado titulo="Más subsanaciones" fila={destacados.mas_subsanaciones} onElegir={verFicha}
          valor={(f) => cantidad(f.subsanaciones, "subsanación pedida", "subsanaciones pedidas")} />
        <Destacado titulo="Más envíos" fila={destacados.mas_enviadas} onElegir={verFicha}
          valor={(f) => cantidad(f.enviadas, "postulación enviada", "postulaciones enviadas")} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Panel titulo="Más postulaciones admisibles" subtitulo="Admisible: cumple los requisitos para ser evaluada (no es la adjudicación).">
          <ListaRanking filas={rankings.mas_admisibles} clave="admisibles" color={COLOR_DECISION.admisibles}
            onElegir={verFicha} vacio="Todavía no hay postulaciones admisibles" />
        </Panel>
        <Panel titulo="Más rechazos (no admisibles)">
          <ListaRanking filas={rankings.mas_no_admisibles} clave="no_admisibles" color={COLOR_DECISION.no_admisibles}
            onElegir={verFicha} vacio="Todavía no hay postulaciones no admisibles" />
        </Panel>
        <Panel titulo="Más subsanaciones solicitadas">
          <ListaRanking filas={rankings.mas_subsanaciones} clave="subsanaciones" color={COLOR_DECISION.subsanaciones}
            onElegir={verFicha} vacio="Todavía no se han pedido subsanaciones" />
        </Panel>
        <Panel titulo="Más postulaciones enviadas">
          <ListaRanking filas={rankings.mas_enviadas} clave="enviadas" color={COLOR_TIEMPO} onElegir={verFicha} />
        </Panel>
      </div>

      <Panel titulo="Detalle por postulante" subtitulo="Postulantes con al menos una postulación enviada. Haga clic en una columna para ordenar por ella.">
        {filas.length === 0 ? (
          <p className="text-gray-400 text-sm text-center py-8">Sin datos con los filtros aplicados</p>
        ) : (
          <div className="overflow-x-auto max-h-[480px]">
            <table className="min-w-full text-sm">
              <thead className="sticky top-0 bg-white">
                <tr className="text-left text-gray-500 border-b">
                  <th className="py-2 pr-4 font-medium">Postulante</th>
                  {COLUMNAS.map((c) => (
                    <th key={c.key} className="py-2 pr-4 font-medium text-right" aria-sort={orden === c.key ? "descending" : "none"}>
                      <button
                        onClick={() => setOrden(c.key)}
                        className={`hover:text-gray-900 ${orden === c.key ? "text-gray-900 font-semibold" : ""}`}
                      >
                        {c.label}{orden === c.key ? " ↓" : ""}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filas.map((f) => (
                  <tr key={f.id} className="border-b last:border-0 hover:bg-gray-50">
                    <td className="py-2 pr-4">
                      <button onClick={() => verFicha(f)} className="text-gray-800 font-medium hover:text-blue-700 hover:underline text-left">
                        {f.nombre}
                      </button>
                      <div className="text-xs text-gray-500">{f.email}</div>
                    </td>
                    {COLUMNAS.map((c) => (
                      <td key={c.key} className={`py-2 pr-4 text-right tabular-nums ${orden === c.key ? "font-semibold text-gray-900" : ""}`}>
                        {f[c.key]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
};

export default AnaliticaPostulantes;
