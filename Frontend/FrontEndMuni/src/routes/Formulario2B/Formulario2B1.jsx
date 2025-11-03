import React from 'react';

const Formulario2B1 = () => {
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
                rows={8}
                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical"
                placeholder="Describa el problema, su impacto en el público objetivo, la importancia de ejecutar el proyecto y las consecuencias de no implementarlo..."
              />
            </div>
          </div>
        </div>

        {/* Additional notes section */}
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <p className="text-sm text-yellow-800 text-center">
            <strong>Nota:</strong> Llenar preferentemente en computador, a máquina o mediante manuscrita utilizando letra imprenta y clara
          </p>
        </div>
      </div>
    </div>
  );
};

export default Formulario2B1;