import React from 'react';
import { useNavigate } from 'react-router-dom';
import styles from "../../css/login.module.css";

const Formulario2B2 = () => {
  const navigate = useNavigate();

  const handleSiguiente = () => {
    // Navigate to the next step (paso3)
    navigate('/form2b/paso3');
  };

  const handleAtras = () => {
    // Navigate back to previous step
    navigate('/form2b/paso1');
  };

  return (
    <div className="p-8">
      <div className="space-y-8">
        {/* 2. OBJETIVOS DEL PROYECTO Section */}
        <div className="border border-gray-300 rounded-lg overflow-hidden">
          {/* Section Header */}
          <div className="bg-blue-800 text-white px-4 py-2">
            <h3 className="text-lg font-bold">2. OBJETIVOS DEL PROYECTO</h3>
          </div>
          
          <div className="p-6 space-y-6">
            {/* Introductory questions */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <p className="text-sm text-blue-800 italic mb-2">
                ¿Cómo espera atender al problema descrito?
              </p>
              <p className="text-sm text-blue-800 italic mb-2">
                ¿Cómo se relaciona el objetivo del proyecto con los objetivos estatutarios de la organización postulante?
              </p>
              <p className="text-sm text-blue-800 italic">
                ¿De qué forma el proyecto contribuye a la independencia de la organización en sus gestiones futuras?
              </p>
            </div>

            {/* OBJETIVO GENERAL */}
            <div className="border border-gray-200 rounded-lg p-4">
              <h4 className="text-md font-bold text-gray-700 mb-3">OBJETIVO GENERAL</h4>
              <p className="text-sm text-gray-600 mb-3 italic">
                ¿Para qué se quiere realizar? El objetivo general debe estar alineado con la problemática señalada, así mismo debe ser alcanzable, medible y concreto.
              </p>
              <textarea
                rows={4}
                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical"
                placeholder="Describa el objetivo general del proyecto..."
              />
            </div>

            {/* OBJETIVOS ESPECÍFICOS */}
            <div className="border border-gray-200 rounded-lg p-4">
              <h4 className="text-md font-bold text-gray-700 mb-3">OBJETIVOS ESPECÍFICOS</h4>
              <p className="text-sm text-gray-600 mb-3 italic">
                Describa acciones concretas mediante las cuales se logrará alcanzar el objetivo general. Los objetivos específicos deben permitir la concreción del objetivo general, deben ser concretos y medibles. Así mismo deben estar alineados con el problema planteado.
              </p>
              <p className="text-sm text-gray-600 mb-4 italic">
                Es necesario que cada objetivo específico enunciado tenga asociada una acción en la sección Actividades.
              </p>
              
              {/* Objective 1 */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Objetivo Específico 1:
                </label>
                <textarea
                  rows={3}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical"
                  placeholder="Describa el primer objetivo específico..."
                />
              </div>

              {/* Objective 2 */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Objetivo Específico 2:
                </label>
                <textarea
                  rows={3}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical"
                  placeholder="Describa el segundo objetivo específico..."
                />
              </div>

              {/* Objective 3 */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Objetivo Específico 3:
                </label>
                <textarea
                  rows={3}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical"
                  placeholder="Describa el tercer objetivo específico..."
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

export default Formulario2B2;