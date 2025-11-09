import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import styles from "../../css/login.module.css";

const Formulario2B4 = () => {
  const navigate = useNavigate();
  const [selectedCriterio, setSelectedCriterio] = useState('');
  const [accionesInclusion, setAccionesInclusion] = useState({ accion1: '', accion2: '' });
  const [accionGenero, setAccionGenero] = useState('');
  const [accionesAmbiental, setAccionesAmbiental] = useState({ medida: '', accion: '' });
  const [definicionDiagnostico, setDefinicionDiagnostico] = useState('');

  const handleSiguiente = () => {
    navigate('/form2b/paso5');
  };

  const handleAtras = () => {
    navigate('/form2b/paso3');
  };

  const handleCriterioChange = (criterio) => {
    setSelectedCriterio(criterio);
  };

  const handleInclusionChange = (field, value) => {
    setAccionesInclusion(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleAmbientalChange = (field, value) => {
    setAccionesAmbiental(prev => ({
      ...prev,
      [field]: value
    }));
  };

  return (
    <div className="p-8">
      <div className="space-y-8">
        {/* 5. Organización sin sede en Arica */}
        <div className="border border-gray-300 rounded-lg overflow-hidden">
          <div className="bg-blue-800 text-white px-4 py-2">
            <h3 className="text-lg font-bold">4. ORGANIZACIÓN SIN SEDE EN ARICA</h3>
          </div>
          <div className="p-6">
            <p className="text-gray-700 mb-4">
              <strong>Si la organización no cuenta con sede en la comuna de Arica:</strong> indicar cómo los resultados del proyecto beneficiarán a los habitantes de la comuna de Arica.
            </p>
            <textarea
              rows={4}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical"
              placeholder="Describa cómo el proyecto beneficiará a los habitantes de Arica si la organización no tiene sede en la comuna..."
            />
          </div>
        </div>

        {/* 6. Criterios de selección */}
        <div className="border border-gray-300 rounded-lg overflow-hidden">
          <div className="bg-blue-800 text-white px-4 py-2">
            <h3 className="text-lg font-bold">5. CRITERIOS DE SELECCIÓN</h3>
          </div>
          <div className="p-6 space-y-6">
            <p className="text-gray-700 font-medium">
              SELECCIONE ENTRE LOS SIGUIENTES CRITERIOS, AQUEL QUE SEA MÁS PERTINENTE EN RELACIÓN AL OBJETIVO Y DESARROLLO DEL PROYECTO:
            </p>

            {/* Originalidad e innovación */}
            <div className="border border-gray-200 rounded-lg p-4">
              <label className="flex items-start space-x-3 cursor-pointer">
                <input
                  type="radio"
                  name="criterio"
                  value="originalidad"
                  checked={selectedCriterio === 'originalidad'}
                  onChange={() => handleCriterioChange('originalidad')}
                  className="mt-1 text-blue-600 focus:ring-blue-500"
                />
                <div className="flex-1">
                  <span className="font-bold text-gray-700">Originalidad e innovación</span>
                  <p className="text-sm text-gray-600 mt-1 italic">
                    Se evalúa la creatividad en la forma de abordar la problemática que atiende el proyecto, desde la definición del diagnóstico hasta las actividades que se proponen.
                  </p>
                  <div className="mt-2 space-y-1 text-sm text-gray-700">
                    <p>• ¿El proyecto da una solución que constituye un cambio de paradigma?</p>
                    <p>• ¿Se trata de una experiencia única o diferente de lo actuado anteriormente?</p>
                    <p>• ¿Se aplica en la solución las mejores prácticas de gestión social y tecnológica existentes en el ámbito abordado?</p>
                  </div>
                  
                  {selectedCriterio === 'originalidad' && (
                    <div className="mt-4">
                      <label className="block text-sm font-bold text-gray-700 mb-2">
                        Definición del diagnóstico:
                      </label>
                      <textarea
                        rows={4}
                        value={definicionDiagnostico}
                        onChange={(e) => setDefinicionDiagnostico(e.target.value)}
                        className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical"
                        placeholder="Describa cómo aborda la problemática desde el diagnóstico hasta las actividades propuestas, destacando la creatividad, innovación y mejores prácticas aplicadas..."
                      />
                    </div>
                  )}
                </div>
              </label>
            </div>

            {/* Inclusión */}
            <div className="border border-gray-200 rounded-lg p-4">
              <label className="flex items-start space-x-3 cursor-pointer">
                <input
                  type="radio"
                  name="criterio"
                  value="inclusion"
                  checked={selectedCriterio === 'inclusion'}
                  onChange={() => handleCriterioChange('inclusion')}
                  className="mt-1 text-blue-600 focus:ring-blue-500"
                />
                <div className="flex-1">
                  <span className="font-bold text-gray-700">Inclusión</span>
                  <p className="text-sm text-gray-600 mt-1 italic">
                    Presentar al menos dos acciones que fomenten la promoción de la inclusión social y equidad social, orientadas a la disminución de barreras, brechas o inequidades sociales respecto de las comunidades y/o personas que presenten diferentes condiciones de vulnerabilidad tanto económica como social; por ejemplo: personas en situación de discapacidad, pueblos indígenas, comunidades afrodescendientes, personas de la diversidad sexual, entre otros.
                  </p>
                  
                  {selectedCriterio === 'inclusion' && (
                    <div className="mt-4 space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Acción de inclusión 1:
                        </label>
                        <textarea
                          rows={3}
                          value={accionesInclusion.accion1}
                          onChange={(e) => handleInclusionChange('accion1', e.target.value)}
                          className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical"
                          placeholder="Describa la primera acción de inclusión..."
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Acción de inclusión 2:
                        </label>
                        <textarea
                          rows={3}
                          value={accionesInclusion.accion2}
                          onChange={(e) => handleInclusionChange('accion2', e.target.value)}
                          className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical"
                          placeholder="Describa la segunda acción de inclusión..."
                        />
                      </div>
                    </div>
                  )}
                </div>
              </label>
            </div>

            {/* Enfoque de género */}
            <div className="border border-gray-200 rounded-lg p-4">
              <label className="flex items-start space-x-3 cursor-pointer">
                <input
                  type="radio"
                  name="criterio"
                  value="genero"
                  checked={selectedCriterio === 'genero'}
                  onChange={() => handleCriterioChange('genero')}
                  className="mt-1 text-blue-600 focus:ring-blue-500"
                />
                <div className="flex-1">
                  <span className="font-bold text-gray-700">Enfoque de género</span>
                  <p className="text-sm text-gray-600 mt-1 italic">
                    Presentar al menos una acción concreta que asegure que hombres y mujeres tengan las mismas oportunidades en el proyecto y/o proponer medidas efectivas para disminuir inequidades (discriminación, injusticias, desigualdades), brechas (la forma de cuantificar las inequidades, injusticia o discriminación), o barreras (todos aquellos obstáculos que se enfrentan para resolver las inequidades detectadas) si existieran, y concientizar con la comunidad trabajada.
                  </p>
                  
                  {selectedCriterio === 'genero' && (
                    <div className="mt-4">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Acción con enfoque de género:
                      </label>
                      <textarea
                        rows={3}
                        value={accionGenero}
                        onChange={(e) => setAccionGenero(e.target.value)}
                        className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical"
                        placeholder="Describa la acción con enfoque de género..."
                      />
                    </div>
                  )}
                </div>
              </label>
            </div>

            {/* Impacto ambiental */}
            <div className="border border-gray-200 rounded-lg p-4">
              <label className="flex items-start space-x-3 cursor-pointer">
                <input
                  type="radio"
                  name="criterio"
                  value="ambiental"
                  checked={selectedCriterio === 'ambiental'}
                  onChange={() => handleCriterioChange('ambiental')}
                  className="mt-1 text-blue-600 focus:ring-blue-500"
                />
                <div className="flex-1">
                  <span className="font-bold text-gray-700">Impacto ambiental</span>
                  <p className="text-sm text-gray-600 mt-1 italic">
                    Presentar al menos una medida de reducción del impacto ambiental que genere el proyecto y una respectiva acción concreta de promoción de actitudes del cuidado hacia el medio ambiente (por ejemplo, acciones de educación ambiental, uso eficiente y optimización del agua, las energías sustentables y/o prácticas de conservación y valorización del patrimonio natural).
                  </p>
                  
                  {selectedCriterio === 'ambiental' && (
                    <div className="mt-4 space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Medida de reducción de impacto ambiental:
                        </label>
                        <textarea
                          rows={3}
                          value={accionesAmbiental.medida}
                          onChange={(e) => handleAmbientalChange('medida', e.target.value)}
                          className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical"
                          placeholder="Describa la medida de reducción de impacto ambiental..."
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Acción de promoción del cuidado ambiental:
                        </label>
                        <textarea
                          rows={3}
                          value={accionesAmbiental.accion}
                          onChange={(e) => handleAmbientalChange('accion', e.target.value)}
                          className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical"
                          placeholder="Describa la acción de promoción del cuidado ambiental..."
                        />
                      </div>
                    </div>
                  )}
                </div>
              </label>
            </div>
          </div>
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

export default Formulario2B4;