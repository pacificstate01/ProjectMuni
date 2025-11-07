import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import styles from "../../css/login.module.css";

const Formulario2B6 = () => {
  const navigate = useNavigate();
  const [resultados, setResultados] = useState(Array(5).fill({
    resultado: '',
    nivelExito: '',
    mediosVerificacion: ''
  }));

  const handleSiguiente = () => {
    navigate('/form2b/paso7');
  };

  const handleAtras = () => {
    navigate('/form2b/paso5');
  };

  const handleResultadoChange = (index, field, value) => {
    const nuevosResultados = [...resultados];
    nuevosResultados[index] = {
      ...nuevosResultados[index],
      [field]: value
    };
    setResultados(nuevosResultados);
  };

  const agregarFila = () => {
    setResultados([...resultados, { resultado: '', nivelExito: '', mediosVerificacion: '' }]);
  };

  const eliminarFila = (index) => {
    if (resultados.length > 1) {
      const nuevosResultados = resultados.filter((_, i) => i !== index);
      setResultados(nuevosResultados);
    }
  };

  return (
    <div className="p-8">
      <div className="space-y-8">
        {/* 9. MEDICIÓN DE LOGRO Section */}
        <div className="border border-gray-300 rounded-lg overflow-hidden">
          <div className="bg-blue-800 text-white px-4 py-2">
            <h3 className="text-lg font-bold">9. MEDICIÓN DE LOGRO</h3>
          </div>
          <div className="p-6">
            {/* Introductory questions */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
              <p className="text-sm text-blue-800 font-medium mb-2">
                ¿Qué metas se propone el proyecto?
              </p>
              <p className="text-sm text-blue-800 font-medium">
                ¿Cuáles serán los medios de verificación?
              </p>
            </div>

            {/* Table for resultados esperados */}
            <div className="overflow-x-auto">
              <table className="min-w-full border border-gray-300">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="border border-gray-300 px-4 py-3 text-left text-sm font-bold text-gray-700 w-1/3">
                      RESULTADOS ESPERADOS
                      <p className="text-xs font-normal text-gray-600 mt-1">
                        Identifique y enuncie el resultado que espera lograr, señale breve descripción del resultado y lo que busca medir.
                      </p>
                    </th>
                    <th className="border border-gray-300 px-4 py-3 text-left text-sm font-bold text-gray-700 w-1/4">
                      NIVEL DE ÉXITO ESPERADO
                      <p className="text-xs font-normal text-gray-600 mt-1">
                        Debe indicar una meta, que cuantifique (numere) el resultado esperado del proyecto.
                      </p>
                    </th>
                    <th className="border border-gray-300 px-4 py-3 text-left text-sm font-bold text-gray-700 w-1/3">
                      MEDIOS DE VERIFICACIÓN
                      <p className="text-xs font-normal text-gray-600 mt-1">
                        Indicar los medios de verificación que presentará el proyecto.
                      </p>
                    </th>
                    <th className="border border-gray-300 px-4 py-3 text-left text-sm font-medium text-gray-700 w-20">
                      Acciones
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {resultados.map((resultado, index) => (
                    <tr key={index} className="hover:bg-gray-50">
                      <td className="border border-gray-300 px-4 py-3">
                        <textarea
                          value={resultado.resultado}
                          onChange={(e) => handleResultadoChange(index, 'resultado', e.target.value)}
                          className="w-full border-0 focus:ring-0 focus:outline-none text-black resize-none"
                          rows="3"
                          placeholder="Describa el resultado esperado..."
                        />
                      </td>
                      <td className="border border-gray-300 px-4 py-3">
                        <textarea
                          value={resultado.nivelExito}
                          onChange={(e) => handleResultadoChange(index, 'nivelExito', e.target.value)}
                          className="w-full border-0 focus:ring-0 focus:outline-none text-black resize-none"
                          rows="3"
                          placeholder="Meta cuantificable..."
                        />
                      </td>
                      <td className="border border-gray-300 px-4 py-3">
                        <textarea
                          value={resultado.mediosVerificacion}
                          onChange={(e) => handleResultadoChange(index, 'mediosVerificacion', e.target.value)}
                          className="w-full border-0 focus:ring-0 focus:outline-none text-black resize-none"
                          rows="3"
                          placeholder="Medios de verificación..."
                        />
                      </td>
                      <td className="border border-gray-300 px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => eliminarFila(index)}
                          className="bg-red-500 hover:bg-red-600 text-white px-2 py-1 rounded text-sm disabled:bg-gray-300 disabled:cursor-not-allowed"
                          disabled={resultados.length === 1}
                        >
                          Eliminar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Add row button */}
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                onClick={agregarFila}
                className="bg-green-500 hover:bg-green-600 text-white font-medium py-2 px-4 rounded-md transition-colors"
              >
                + Agregar otra fila
              </button>
            </div>
          </div>
        </div>

        {/* Additional notes section */}
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <p className="text-sm text-yellow-800 text-center">
            <strong>Nota:</strong> Llenar preferentemente en computador, a máquina o mediante manuscrita utilizando letra imprenta y clara
          </p>
        </div>

        {/* Navigation Buttons */}
        <div className="grid grid-cols-2 gap-4 mt-10">
          <button
            onClick={handleAtras}
            className={`w-full relative py-2.5 px-5 rounded-lg font-medium group overflow-hidden border border-gray-300 ${styles.gradientBorderYellow}`}
            type="button"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-yellow-500 to-yellow-600 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10"></div>
            <div className="absolute inset-0 bg-white rounded-lg group-hover:opacity-0 transition-opacity duration-300 z-20"></div>
            <span className="relative text-gray-900 group-hover:text-white transition-colors duration-300 z-30">
              Atrás
            </span>
          </button>

          <button
            onClick={handleSiguiente}
            className={`w-full relative py-2.5 px-5 rounded-lg font-medium group overflow-hidden ${styles.gradientBorder}`}
            type="button"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-cyan-500 to-blue-500 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10"></div>
            <div className="absolute inset-0 bg-white rounded-lg group-hover:opacity-0 transition-opacity duration-300 z-20"></div>
            <span className="relative text-gray-900 group-hover:text-white transition-colors duration-300 z-30">
              Siguiente
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default Formulario2B6;