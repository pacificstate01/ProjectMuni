import React from 'react';
import { useNavigate } from 'react-router-dom';
import styles from "../../css/login.module.css";

const Formulario2B1 = () => {
  const navigate = useNavigate();

  const handleSiguiente = () => {
    // Navigate to the next step (paso2)
    navigate('/form2b/paso2');
  };

  const handleAtras = () => {
    // Navigate back to main menu
    navigate('/');
  };

  return (
    <div className="p-8">
      <div className="space-y-8">
        {/* I. PROGRAMA O PROYECTO Section */}
        <div className="border border-gray-300 rounded-lg overflow-hidden">
          {/* Section Header */}
          <div className="bg-blue-800 text-white px-4 py-2">
            <h3 className="text-lg font-bold">I. PROGRAMA O PROYECTO</h3>
          </div>
          
          <div className="p-6 space-y-6">
            {/* 1. TÍTULO */}
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                1. TÍTULO:
              </label>
              <input
                type="text"
                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black"
                placeholder="Ingrese el título del programa o proyecto"
              />
            </div>

            {/* 2. DESCRIPCIÓN Y JUSTIFICACIÓN DEL PROBLEMA */}
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                2. DESCRIPCIÓN Y JUSTIFICACIÓN DEL PROBLEMA:
              </label>
              <p className="text-sm text-gray-600 mb-3 italic">
                ¿Cuál es o son los problemas que busca resolver a través de su proyecto? 
                ¿De qué forma el problema afecta al público objetivo? 
                ¿Por qué resulta importante ejecutar el proyecto para abordar el problema? 
                ¿Qué ocurre si no se implementa?
              </p>
              <textarea
                rows={6}
                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical mb-4"
                placeholder="Describa el problema, su impacto en el público objetivo, la importancia de ejecutar el proyecto y las consecuencias de no implementarlo..."
              />
              
              {/* Additional information section */}
              <div className="mt-4">
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  Señalar información relevante que permite entender el problema (citar y acompañar informes, estudios, estadísticas, experiencia de la organización, etc.):
                </label>
                <textarea
                  rows={4}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical"
                  placeholder="Incluya informes, estudios, estadísticas, experiencia de la organización u otra información relevante que respalde la comprensión del problema..."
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

export default Formulario2B1;