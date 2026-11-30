import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { analyticsAPI } from "../../../services/api";
import { Tarjeta, Panel, Destacado, Cargando } from "./comunes";
import { COLOR_DECISION, COLOR_TIEMPO, porcentaje, duracion, cantidad } from "./formato";

const SERIES = [
  { key: "admisibles", nombre: "Admisibles" },
  { key: "subsanaciones", nombre: "Subsanaciones" },
  { key: "no_admisibles", nombre: "No admisibles" },
];

const TooltipDecisiones = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-md px-3 py-2 text-sm">
      <p className="font-semibold text-gray-800 mb-1">{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="text-gray-700 flex items-center gap-2">
          <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: p.color }} />
          {p.name}: <strong className="tabular-nums">{p.value}</strong>
        </p>
      ))}
    </div>
  );
};

const TooltipTiempo = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  const f = payload[0].payload;
  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-md px-3 py-2 text-sm">
      <p className="font-semibold text-gray-800 mb-1">{label}</p>
      <p className="text-gray-700">Promedio: <strong>{duracion(f.horas_promedio)}</strong></p>
      <p className="text-gray-700">Mediana: <strong>{duracion(f.horas_mediana)}</strong></p>
      <p className="text-gray-500 text-xs">{cantidad(f.decisiones_medidas, "decisión medida", "decisiones medidas")}</p>
    </div>
  );
};

// "Revisores" tab of the analytics: decisions and review time of each reviewer
const AnaliticaRevisores = ({ params }) => {
  const navigate = useNavigate();
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");
  const clave = JSON.stringify(params);

  useEffect(() => {
    let vigente = true;
    setError("");
    analyticsAPI.getAnaliticaRevisores(JSON.parse(clave))
      .then((d) => vigente && setDatos(d))
      .catch((err) => vigente && setError(err.response?.data?.error || "No se pudo cargar la analítica de revisores."));
    return () => {
      vigente = false;
    };
  }, [clave]);

  if (error) return <p className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4 text-sm">{error}</p>;
  if (!datos) return <Cargando />;

  const { resumen, destacados, revisores } = datos;
  const verPerfil = (f) => navigate(`/admin/revisores/${f.id}`);
  const alto = Math.max(160, revisores.length * 44 + 60);
  const conTiempo = revisores.filter((f) => f.horas_promedio !== null).sort((a, b) => a.horas_promedio - b.horas_promedio);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Tarjeta titulo="Revisores con actividad" valor={resumen.revisores_con_actividad} />
        <Tarjeta titulo="Decisiones" valor={resumen.decisiones} detalle="Admisibles + no admisibles" />
        <Tarjeta titulo="Subsanaciones pedidas" valor={resumen.subsanaciones} />
        <Tarjeta titulo="Tiempo promedio de revisión" valor={duracion(resumen.horas_promedio)}
          detalle="Desde que toma la revisión hasta que decide" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Destacado titulo="Más admite" fila={destacados.mas_admite} onElegir={verPerfil}
          valor={(f) => `${cantidad(f.admisibles, "admisible", "admisibles")} · ${porcentaje(f.tasa_admision)} de sus decisiones`} />
        <Destacado titulo="Más rechaza" fila={destacados.mas_rechaza} onElegir={verPerfil}
          valor={(f) => `${cantidad(f.no_admisibles, "no admisible", "no admisibles")} · ${porcentaje(f.tasa_rechazo)} de sus decisiones`} />
        <Destacado titulo="Más subsanaciones" fila={destacados.mas_subsanaciones} onElegir={verPerfil}
          valor={(f) => cantidad(f.subsanaciones, "subsanación pedida", "subsanaciones pedidas")} />
        <Destacado titulo="Más rápido" fila={destacados.mas_rapido} onElegir={verPerfil}
          valor={(f) => `${duracion(f.horas_promedio)} en promedio`} />
      </div>

      {revisores.length === 0 ? (
        <Panel titulo="Decisiones por revisor">
          <p className="text-gray-400 text-sm text-center py-8">Sin actividad de revisores con los filtros aplicados</p>
        </Panel>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Panel titulo="Decisiones por revisor">
              <div style={{ height: alto }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={revisores} layout="vertical" margin={{ left: 8, right: 16 }} barGap={2} barCategoryGap="28%">
                    <CartesianGrid horizontal={false} stroke="#E5E7EB" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: "#6B7280" }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="nombre" width={130} tick={{ fontSize: 12, fill: "#374151" }} axisLine={false} tickLine={false} />
                    <Tooltip content={<TooltipDecisiones />} cursor={{ fill: "#F3F4F6" }} />
                    {SERIES.map((s) => (
                      <Bar key={s.key} dataKey={s.key} name={s.nombre} fill={COLOR_DECISION[s.key]}
                        radius={[0, 4, 4, 0]} maxBarSize={12} stroke="#fff" strokeWidth={1} />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
              {/* Legend in the same order as the bars; the text keeps the text color */}
              <div className="flex flex-wrap justify-center gap-4 mt-2 text-xs text-gray-600">
                {SERIES.map((s) => (
                  <span key={s.key} className="flex items-center gap-1.5">
                    <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: COLOR_DECISION[s.key] }} />
                    {s.nombre}
                  </span>
                ))}
              </div>
            </Panel>
            <Panel titulo="Tiempo promedio de revisión" subtitulo="Horas desde que el revisor toma la postulación hasta su decisión. Menos es más rápido.">
              {conTiempo.length === 0 ? (
                <p className="text-gray-400 text-sm text-center py-8">Sin decisiones medidas</p>
              ) : conTiempo.every((f) => f.horas_promedio < 0.05) ? (
                <p className="text-gray-500 text-sm text-center py-8">
                  Todas las decisiones medidas se tomaron en menos de 3 minutos desde que se inició la revisión.
                </p>
              ) : (
                <div style={{ height: Math.max(160, conTiempo.length * 44 + 40) }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={conTiempo} layout="vertical" margin={{ left: 8, right: 16 }} barCategoryGap="35%">
                      <CartesianGrid horizontal={false} stroke="#E5E7EB" />
                      <XAxis type="number" tick={{ fontSize: 12, fill: "#6B7280" }} axisLine={false} tickLine={false} unit=" h" />
                      <YAxis type="category" dataKey="nombre" width={130} tick={{ fontSize: 12, fill: "#374151" }} axisLine={false} tickLine={false} />
                      <Tooltip content={<TooltipTiempo />} cursor={{ fill: "#F3F4F6" }} />
                      <Bar dataKey="horas_promedio" name="Promedio" fill={COLOR_TIEMPO} radius={[0, 4, 4, 0]} maxBarSize={14} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Panel>
          </div>

          <Panel titulo="Detalle por revisor" subtitulo="Incluye revisores deshabilitados. La tasa se calcula sobre admisibles y no admisibles.">
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="text-left text-gray-500 border-b">
                    <th className="py-2 pr-4 font-medium">Revisor</th>
                    <th className="py-2 pr-4 font-medium text-right">Revisiones</th>
                    <th className="py-2 pr-4 font-medium text-right">Admisibles</th>
                    <th className="py-2 pr-4 font-medium text-right">No admisibles</th>
                    <th className="py-2 pr-4 font-medium text-right">Subsanaciones</th>
                    <th className="py-2 pr-4 font-medium text-right">Tasa de admisión</th>
                    <th className="py-2 pr-4 font-medium text-right">Tiempo promedio</th>
                    <th className="py-2 font-medium text-right">Mediana</th>
                  </tr>
                </thead>
                <tbody>
                  {revisores.map((f) => (
                    <tr key={f.id} className="border-b last:border-0 hover:bg-gray-50">
                      <td className="py-2 pr-4">
                        <button onClick={() => verPerfil(f)} className="text-gray-800 font-medium hover:text-blue-700 hover:underline text-left">
                          {f.nombre}
                        </button>
                        <span className="text-xs text-gray-500 ml-2">{f.rol}</span>
                        {!f.is_active && <span className="ml-2 bg-gray-500 text-white px-1.5 py-0.5 rounded text-[10px]">Deshabilitado</span>}
                      </td>
                      <td className="py-2 pr-4 text-right tabular-nums">{f.revisiones_iniciadas}</td>
                      <td className="py-2 pr-4 text-right tabular-nums">{f.admisibles}</td>
                      <td className="py-2 pr-4 text-right tabular-nums">{f.no_admisibles}</td>
                      <td className="py-2 pr-4 text-right tabular-nums">{f.subsanaciones}</td>
                      <td className="py-2 pr-4 text-right tabular-nums">{porcentaje(f.tasa_admision)}</td>
                      <td className="py-2 pr-4 text-right tabular-nums">{duracion(f.horas_promedio)}</td>
                      <td className="py-2 text-right tabular-nums">{duracion(f.horas_mediana)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}
    </div>
  );
};

export default AnaliticaRevisores;
