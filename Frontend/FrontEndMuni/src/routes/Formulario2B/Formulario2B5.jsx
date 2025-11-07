import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import styles from "../../css/login.module.css";

const Formulario2B5 = () => {
  const navigate = useNavigate();
  const [actividades, setActividades] = useState(Array(10).fill({
    actividad: '',
    fechaInicio: '',
    fechaTermino: '',
    responsable: '',
    antecedente: ''
  }));

  const handleSiguiente = () => {
    navigate('/form2b/paso6');
  };

  const handleAtras = () => {
    navigate('/form2b/paso4');
  };

  const handleActividadChange = (index, field, value) => {
    const nuevasActividades = [...actividades];
    nuevasActividades[index] = {
      ...nuevasActividades[index],
      [field]: value
    };
    setActividades(nuevasActividades);
  };

  return (
    <div className="p-8">
      <div className="space-y-8">
        {/* 7. PLAN DE ACCIÓN Section */}
        <div className="border border-gray-300 rounded-lg overflow-hidden">
          <div className="bg-blue-800 text-white px-4 py-2">
            <h3 className="text-lg font-bold">7. PLAN DE ACCIÓN</h3>
          </div>
          <div className="p-6">
            <p className="text-gray-700 mb-6">
              Describa las actividades, según orden cronológico en que se desarrollarán, las fechas estimadas de realización, la persona responsable de implementarlas y cualquier otro dato relevante.
            </p>

            {/* Table for actividades */}
            <div className="overflow-x-auto">
              <table className="min-w-full border border-gray-300">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="border border-gray-300 px-4 py-2 text-left text-sm font-medium text-gray-700 w-16">
                      Actividad
                    </th>
                    <th className="border border-gray-300 px-4 py-2 text-left text-sm font-medium text-gray-700">
                      Fecha estimada de inicio
                    </th>
                    <th className="border border-gray-300 px-4 py-2 text-left text-sm font-medium text-gray-700">
                      Fecha estimada de término
                    </th>
                    <th className="border border-gray-300 px-4 py-2 text-left text-sm font-medium text-gray-700">
                      Responsable
                    </th>
                    <th className="border border-gray-300 px-4 py-2 text-left text-sm font-medium text-gray-700">
                      Otro antecedente
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {actividades.map((actividad, index) => (
                    <tr key={index} className="hover:bg-gray-50">
                      <td className="border border-gray-300 px-4 py-2 font-medium text-gray-700">
                        {index + 1}.
                      </td>
                      <td className="border border-gray-300 px-4 py-2">
                        <input
                          type="date"
                          value={actividad.fechaInicio}
                          onChange={(e) => handleActividadChange(index, 'fechaInicio', e.target.value)}
                          className="w-full border-0 focus:ring-0 focus:outline-none text-black"
                        />
                      </td>
                      <td className="border border-gray-300 px-4 py-2">
                        <input
                          type="date"
                          value={actividad.fechaTermino}
                          onChange={(e) => handleActividadChange(index, 'fechaTermino', e.target.value)}
                          className="w-full border-0 focus:ring-0 focus:outline-none text-black"
                        />
                      </td>
                      <td className="border border-gray-300 px-4 py-2">
                        <input
                          type="text"
                          value={actividad.responsable}
                          onChange={(e) => handleActividadChange(index, 'responsable', e.target.value)}
                          className="w-full border-0 focus:ring-0 focus:outline-none text-black"
                          placeholder="Nombre del responsable"
                        />
                      </td>
                      <td className="border border-gray-300 px-4 py-2">
                        <input
                          type="text"
                          value={actividad.antecedente}
                          onChange={(e) => handleActividadChange(index, 'antecedente', e.target.value)}
                          className="w-full border-0 focus:ring-0 focus:outline-none text-black"
                          placeholder="Otros antecedentes"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* 8. PLAN DE DIFUSIÓN Section */}
        <div className="border border-gray-300 rounded-lg overflow-hidden">
          <div className="bg-blue-800 text-white px-4 py-2">
            <h3 className="text-lg font-bold">8. PLAN DE DIFUSIÓN</h3>
          </div>
          <div className="p-6">
            <p className="text-gray-700 mb-4">
              Describa un plan de difusión que contemple registro fotográfico de las actividades involucradas al proyecto, los medios de difusión de los mismos y que incluya al menos un hito comunicaciones en el que se convoque y mencione a la Municipalidad de Árica como origen del financiamiento (afiches, lienzos, invitaciones, etc.)
            </p>
            
            <div className="space-y-6">
              {/* Registro fotográfico */}
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  Registro Fotográfico:
                </label>
                <textarea
                  rows={3}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical"
                  placeholder="Describa el plan de registro fotográfico de las actividades..."
                />
              </div>

              {/* Medios de difusión */}
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  Medios de Difusión:
                </label>
                <textarea
                  rows={3}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical"
                  placeholder="Describa los medios de difusión que utilizará (redes sociales, prensa, radio, etc.)..."
                />
              </div>

              {/* Hito comunicacional */}
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  Hito Comunicacional - Mención a Municipalidad de Árica:
                </label>
                <textarea
                  rows={3}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical"
                  placeholder="Describa al menos un hito donde se mencione a la Municipalidad de Árica como origen del financiamiento..."
                />
              </div>

              {/* Materiales de difusión */}
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  Materiales de Difusión:
                </label>
                <textarea
                  rows={2}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical"
                  placeholder="Describa los materiales de difusión (afiches, lienzos, invitaciones, etc.)..."
                />
              </div>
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

export default Formulario2B5;