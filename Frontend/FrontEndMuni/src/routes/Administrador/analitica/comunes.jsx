import React from "react";

export const Tarjeta = ({ titulo, valor, detalle }) => (
  <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{titulo}</p>
    <p className="text-3xl font-bold text-gray-900 mt-2 tabular-nums">{valor}</p>
    {detalle && <p className="text-xs text-gray-500 mt-1">{detalle}</p>}
  </div>
);

// The leader of a ranking: name (opens its detail) and its figure
export const Destacado = ({ titulo, fila, valor, onElegir }) => (
  <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{titulo}</p>
    {fila ? (
      <>
        <button onClick={() => onElegir(fila)} className="block text-lg font-bold text-gray-900 mt-2 truncate hover:text-blue-700 hover:underline text-left">
          {fila.nombre}
        </button>
        <p className="text-sm text-gray-600 mt-0.5">{valor(fila)}</p>
      </>
    ) : (
      <p className="text-sm text-gray-400 mt-2">Sin datos</p>
    )}
  </div>
);

export const Panel = ({ titulo, subtitulo, children, className = "" }) => (
  <div className={`bg-white border border-gray-200 rounded-xl p-5 shadow-sm ${className}`}>
    <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">{titulo}</h3>
    {subtitulo && <p className="text-xs text-gray-500 mt-1">{subtitulo}</p>}
    <div className="mt-4">{children}</div>
  </div>
);

// Ranking as labeled bars: the name and the value are text, the bar only shows the proportion
export const ListaRanking = ({ filas, clave, color, sufijo = "", onElegir, vacio = "Sin datos" }) => {
  if (!filas?.length) return <p className="text-gray-400 text-sm text-center py-8">{vacio}</p>;
  const maximo = Math.max(...filas.map((f) => f[clave])) || 1;
  return (
    <ol className="space-y-3">
      {filas.map((f, i) => (
        <li key={f.id}>
          <div className="flex justify-between text-sm mb-1 gap-2">
            <button
              onClick={() => onElegir?.(f)}
              className="text-gray-700 truncate font-medium text-left hover:text-blue-700 hover:underline"
              title="Ver detalle"
            >
              <span className="text-gray-400 tabular-nums mr-2">{i + 1}.</span>
              {f.nombre}
            </button>
            <span className="text-gray-700 font-bold tabular-nums whitespace-nowrap">{f[clave]}{sufijo}</span>
          </div>
          <div className="w-full bg-gray-100 rounded h-1.5">
            <div className="h-1.5 rounded" style={{ width: `${(f[clave] / maximo) * 100}%`, backgroundColor: color }} />
          </div>
        </li>
      ))}
    </ol>
  );
};

export const Cargando = () => (
  <div className="text-center py-16">
    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-gray-800 mx-auto"></div>
    <p className="mt-3 text-gray-500 text-sm">Cargando...</p>
  </div>
);
