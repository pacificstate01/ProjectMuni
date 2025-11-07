import React from 'react';
import { useNavigate } from 'react-router-dom';
import styles from "../../css/login.module.css";

const Formulario2B3 = () => {
  const navigate = useNavigate();

  const handleSiguiente = () => {
    navigate('/form2b/paso4');
  };

  const handleAtras = () => {
    navigate('/form2b/paso2');
  };

  return (
    <div className="p-8">
      <div className="space-y-8">
        {/* 4. PÚBLICO OBJETIVO Section */}
        <div className="border border-gray-300 rounded-lg overflow-hidden">
          {/* Section Header */}
          <div className="bg-blue-800 text-white px-4 py-2">
            <h3 className="text-lg font-bold">4. PÚBLICO OBJETIVO</h3>
          </div>
          
          <div className="p-6 space-y-8">
            {/* Introductory text */}
            <div className="text-center">
              <p className="text-gray-700 font-medium">
                Identificar los beneficiarios del proyecto.
              </p>
            </div>

            {/* a) Beneficiarios Directos */}
            <div className="border border-gray-200 rounded-lg p-6 bg-gray-50">
              <h4 className="text-md font-bold text-gray-700 mb-4">a) BENEFICIARIOS DIRECTOS</h4>
              <p className="text-sm text-gray-600 mb-4 italic">
                Son aquellos que participarán directamente en el proyecto, y, por consiguiente, se beneficiarán de su implementación (socios y personas de la comunidad directamente involucrada).
              </p>

              {/* Número total */}
              <div className="mb-6">
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  Número total de Beneficiarios directos del proyecto:
                </label>
                <input
                  type="number"
                  min="0"
                  className="w-32 border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black"
                  placeholder="0"
                />
              </div>

              {/* Características principales */}
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  Características principales:
                </label>
                <p className="text-sm text-gray-600 mb-3 italic">
                  Se debe identificar las características de tipo sociodemográficas y socioeconómicas de la población beneficiaria, incluyendo tramo etario y criterios de selección que se utilizará para seleccionar a los participantes del proyecto. (describa, por ejemplo, si pertenecen a los siguientes grupos como: pueblos originarios, niñez, juventud, personas mayores, personas con discapacidad, personas en situación de calle, personas de la diversidad sexual, entre otros).
                </p>
                <textarea
                  rows={6}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical"
                  placeholder="Describa las características sociodemográficas, tramo etario, criterios de selección y grupos específicos de los beneficiarios directos..."
                />
              </div>
            </div>

            {/* b) Beneficiarios Indirectos */}
            <div className="border border-gray-200 rounded-lg p-6 bg-gray-50">
              <h4 className="text-md font-bold text-gray-700 mb-4">b) BENEFICIARIOS INDIRECTOS</h4>
              <p className="text-sm text-gray-600 mb-4 italic">
                Son aquellos que, con frecuencia, aunque no participen directamente del proyecto, de igual modo serán alcanzadas e influenciadas por el mismo. (Ej. La comunidad del entorno).
              </p>

              {/* Número aproximado */}
              <div className="mb-6">
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  Número aproximado de Beneficiarios indirectos del proyecto:
                </label>
                <input
                  type="number"
                  min="0"
                  className="w-32 border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black"
                  placeholder="0"
                />
              </div>

              {/* Características principales */}
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  Características principales:
                </label>
                <p className="text-sm text-gray-600 mb-3 italic">
                  Describa las principales características de la comunidad y su entorno (económico, social, ambiental, cultural, legal, etc.), y cómo impactará el proyecto.
                </p>
                <textarea
                  rows={6}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical"
                  placeholder="Describa las características de la comunidad, el entorno y el impacto esperado del proyecto en los beneficiarios indirectos..."
                />
              </div>
            </div>
          </div>
        </div>


        {/* Navigation Buttons */}
        <div className="grid grid-cols-2 gap-4 mt-10">
          {/* Atrás Button */}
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

          {/* Siguiente Button */}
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

export default Formulario2B3;