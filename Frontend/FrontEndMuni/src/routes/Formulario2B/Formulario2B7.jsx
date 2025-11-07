import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import styles from "../../css/login.module.css";

const Formulario2B7 = () => {
  const navigate = useNavigate();
  const [presupuesto, setPresupuesto] = useState([
    { item: 'Materiales Aseo y Oficina.', detalle: '', valorUnitario: '', valorTotal: '', montoAsignado: '', montoAprobado: '' },
    { item: 'Insumos médicos y Afines.', detalle: '', valorUnitario: '', valorTotal: '', montoAsignado: '', montoAprobado: '' },
    { item: 'Alimentación para Actividad.', detalle: '', valorUnitario: '', valorTotal: '', montoAsignado: '', montoAprobado: '' },
    { item: 'Pasajes y Movilización.', detalle: '', valorUnitario: '', valorTotal: '', montoAsignado: '', montoAprobado: '' },
    { item: 'Reparaciones y mejoras menores de la sede de funcionamiento.', detalle: '', valorUnitario: '', valorTotal: '', montoAsignado: '', montoAprobado: '' },
    { item: 'Otros (especificar).', detalle: '', valorUnitario: '', valorTotal: '', montoAsignado: '', montoAprobado: '' }
  ]);

  const [otrosItems, setOtrosItems] = useState([]);

  const handleSiguiente = () => {
    // Handle final submission
    console.log("Formulario completado");
    // Navigate to confirmation or main menu
    navigate('/menu');
  };

  const handleAtras = () => {
    navigate('/form2b/paso6');
  };

  const handlePresupuestoChange = (index, field, value) => {
    const nuevoPresupuesto = [...presupuesto];
    nuevoPresupuesto[index] = {
      ...nuevoPresupuesto[index],
      [field]: value
    };
    
    // Auto-calculate valorTotal if valorUnitario changes
    if (field === 'valorUnitario') {
      // You can add quantity logic here if needed
      nuevoPresupuesto[index].valorTotal = value;
    }
    
    setPresupuesto(nuevoPresupuesto);
  };

  const agregarOtroItem = () => {
    setOtrosItems([...otrosItems, { item: 'Otros (especificar).', detalle: '', valorUnitario: '', valorTotal: '', montoAsignado: '', montoAprobado: '' }]);
  };

  const eliminarOtroItem = (index) => {
    const nuevosItems = otrosItems.filter((_, i) => i !== index);
    setOtrosItems(nuevosItems);
  };

  const calcularTotal = (campo) => {
    const todosItems = [...presupuesto, ...otrosItems];
    return todosItems.reduce((total, item) => {
      const valor = parseFloat(item[campo]) || 0;
      return total + valor;
    }, 0);
  };

  return (
    <div className="p-8">
      <div className="space-y-8">
        {/* 10. PRESUPUESTO Section */}
        <div className="border border-gray-300 rounded-lg overflow-hidden">
          <div className="bg-blue-800 text-white px-4 py-2">
            <h3 className="text-lg font-bold">10. PRESUPUESTO</h3>
          </div>
          <div className="p-6">
            {/* Introductory text */}
            <div className="mb-6">
              <p className="text-gray-700 mb-4">
                El presupuesto asociado al proyecto debe ser acorde con los costos asociados a las actividades propuestas.
              </p>
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <p className="text-sm text-yellow-800 font-medium">
                  <strong>Recordar:</strong> Debe presentar tres (3) cotizaciones.
                </p>
                <p className="text-sm text-yellow-800 mt-1">
                  ¿Cuál es el monto total del proyecto? ¿En qué se va a gastar el financiamiento solicitado? ¿Cuáles son los gastos de operación del proyecto?
                </p>
              </div>
            </div>

            {/* Budget Table */}
            <div className="overflow-x-auto">
              <table className="min-w-full border border-gray-300 text-sm">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="border border-gray-300 px-3 py-2 text-left font-bold text-gray-700 w-1/6">
                      ITEM
                    </th>
                    <th className="border border-gray-300 px-3 py-2 text-left font-bold text-gray-700 w-1/4">
                      DETALLE
                    </th>
                    <th className="border border-gray-300 px-3 py-2 text-left font-bold text-gray-700 w-1/6">
                      VALOR UNITARIO
                    </th>
                    <th className="border border-gray-300 px-3 py-2 text-left font-bold text-gray-700 w-1/6">
                      VALOR TOTAL
                    </th>
                    <th className="border border-gray-300 px-3 py-2 text-left font-bold text-gray-700 w-1/6">
                      MONTO ASIGNADO COMISIÓN (Exclusivo IMA)
                    </th>
                    <th className="border border-gray-300 px-3 py-2 text-left font-bold text-gray-700 w-1/6">
                      MONTO APROBADO (Exclusivo IMA)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {presupuesto.map((item, index) => (
                    <tr key={index} className="hover:bg-gray-50">
                      <td className="border border-gray-300 px-3 py-2 font-medium text-gray-700">
                        {item.item}
                      </td>
                      <td className="border border-gray-300 px-3 py-2">
                        <input
                          type="text"
                          value={item.detalle}
                          onChange={(e) => handlePresupuestoChange(index, 'detalle', e.target.value)}
                          className="w-full border-0 focus:ring-0 focus:outline-none text-black text-sm"
                          placeholder="Especificar detalles..."
                        />
                      </td>
                      <td className="border border-gray-300 px-3 py-2">
                        <input
                          type="number"
                          value={item.valorUnitario}
                          onChange={(e) => handlePresupuestoChange(index, 'valorUnitario', e.target.value)}
                          className="w-full border-0 focus:ring-0 focus:outline-none text-black text-sm"
                          placeholder="$0"
                        />
                      </td>
                      <td className="border border-gray-300 px-3 py-2">
                        <input
                          type="number"
                          value={item.valorTotal}
                          onChange={(e) => handlePresupuestoChange(index, 'valorTotal', e.target.value)}
                          className="w-full border-0 focus:ring-0 focus:outline-none text-black text-sm"
                          placeholder="$0"
                        />
                      </td>
                      <td className="border border-gray-300 px-3 py-2">
                        <input
                          type="number"
                          value={item.montoAsignado}
                          onChange={(e) => handlePresupuestoChange(index, 'montoAsignado', e.target.value)}
                          className="w-full border-0 focus:ring-0 focus:outline-none text-black text-sm"
                          placeholder="$0"
                        />
                      </td>
                      <td className="border border-gray-300 px-3 py-2">
                        <input
                          type="number"
                          value={item.montoAprobado}
                          onChange={(e) => handlePresupuestoChange(index, 'montoAprobado', e.target.value)}
                          className="w-full border-0 focus:ring-0 focus:outline-none text-black text-sm"
                          placeholder="$0"
                        />
                      </td>
                    </tr>
                  ))}
                  
                  {/* Additional "Otros" items */}
                  {otrosItems.map((item, index) => (
                    <tr key={`otros-${index}`} className="hover:bg-gray-50">
                      <td className="border border-gray-300 px-3 py-2 font-medium text-gray-700">
                        Otros (especificar).
                      </td>
                      <td className="border border-gray-300 px-3 py-2">
                        <input
                          type="text"
                          value={item.detalle}
                          onChange={(e) => {
                            const nuevosItems = [...otrosItems];
                            nuevosItems[index].detalle = e.target.value;
                            setOtrosItems(nuevosItems);
                          }}
                          className="w-full border-0 focus:ring-0 focus:outline-none text-black text-sm"
                          placeholder="Especificar detalles..."
                        />
                      </td>
                      <td className="border border-gray-300 px-3 py-2">
                        <input
                          type="number"
                          value={item.valorUnitario}
                          onChange={(e) => {
                            const nuevosItems = [...otrosItems];
                            nuevosItems[index].valorUnitario = e.target.value;
                            setOtrosItems(nuevosItems);
                          }}
                          className="w-full border-0 focus:ring-0 focus:outline-none text-black text-sm"
                          placeholder="$0"
                        />
                      </td>
                      <td className="border border-gray-300 px-3 py-2">
                        <input
                          type="number"
                          value={item.valorTotal}
                          onChange={(e) => {
                            const nuevosItems = [...otrosItems];
                            nuevosItems[index].valorTotal = e.target.value;
                            setOtrosItems(nuevosItems);
                          }}
                          className="w-full border-0 focus:ring-0 focus:outline-none text-black text-sm"
                          placeholder="$0"
                        />
                      </td>
                      <td className="border border-gray-300 px-3 py-2">
                        <input
                          type="number"
                          value={item.montoAsignado}
                          onChange={(e) => {
                            const nuevosItems = [...otrosItems];
                            nuevosItems[index].montoAsignado = e.target.value;
                            setOtrosItems(nuevosItems);
                          }}
                          className="w-full border-0 focus:ring-0 focus:outline-none text-black text-sm"
                          placeholder="$0"
                        />
                      </td>
                      <td className="border border-gray-300 px-3 py-2">
                        <input
                          type="number"
                          value={item.montoAprobado}
                          onChange={(e) => {
                            const nuevosItems = [...otrosItems];
                            nuevosItems[index].montoAprobado = e.target.value;
                            setOtrosItems(nuevosItems);
                          }}
                          className="w-full border-0 focus:ring-0 focus:outline-none text-black text-sm"
                          placeholder="$0"
                        />
                      </td>
                    </tr>
                  ))}
                  
                  {/* Total Row */}
                  <tr className="bg-gray-100 font-bold">
                    <td colSpan="2" className="border border-gray-300 px-3 py-2 text-right">
                      TOTAL
                    </td>
                    <td className="border border-gray-300 px-3 py-2">
                      ${calcularTotal('valorUnitario').toLocaleString()}
                    </td>
                    <td className="border border-gray-300 px-3 py-2">
                      ${calcularTotal('valorTotal').toLocaleString()}
                    </td>
                    <td className="border border-gray-300 px-3 py-2">
                      ${calcularTotal('montoAsignado').toLocaleString()}
                    </td>
                    <td className="border border-gray-300 px-3 py-2">
                      ${calcularTotal('montoAprobado').toLocaleString()}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Add more "Otros" items button */}
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                onClick={agregarOtroItem}
                className="bg-blue-500 hover:bg-blue-600 text-white font-medium py-2 px-4 rounded-md transition-colors"
              >
                + Agregar otro ítem
              </button>
            </div>
          </div>
        </div>

        {/* Justificación de gastos section */}
        <div className="border border-gray-300 rounded-lg overflow-hidden">
          <div className="bg-blue-800 text-white px-4 py-2">
            <h3 className="text-lg font-bold">Justificación de gastos en prestación de servicios o contratación de personal remunerado</h3>
          </div>
          <div className="p-6 space-y-6">
            <p className="text-gray-700 text-sm">
              El monto y detalle deberá insertarse en el Item "Otros".
            </p>

            {/* 1. Gasto en prestación de servicios */}
            <div className="border border-gray-200 rounded-lg p-4">
              <h4 className="text-md font-bold text-gray-700 mb-3">1. Gasto en prestación de servicios (a honorarios)</h4>
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4">
                <p className="text-sm text-yellow-800">
                  <strong>Recordar:</strong> Deberá adjuntar adicionalmente currículum vitae debidamente firmado y certificado de título, que deberá estar debidamente registrado y reconocido, si este ha sido obtenido en el extranjero.
                </p>
              </div>
              <textarea
                rows={4}
                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical"
                placeholder="Describa los gastos en prestación de servicios..."
              />
            </div>

            {/* 2. Gasto en pago de remuneraciones */}
            <div className="border border-gray-200 rounded-lg p-4">
              <h4 className="text-md font-bold text-gray-700 mb-3">2. Gasto en pago de remuneraciones</h4>
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4">
                <p className="text-sm text-yellow-800">
                  <strong>Recordar:</strong> Deberá adjuntar adicionalmente contrato de trabajo, liquidaciones de sueldo y documentos que respalden el pago de las leyes sociales.
                </p>
              </div>
              <textarea
                rows={4}
                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black resize-vertical"
                placeholder="Describa los gastos en pago de remuneraciones..."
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
            className={`w-full relative py-2.5 px-5 rounded-lg font-medium group overflow-hidden ${styles.gradientBorderGreen}`}
            type="button"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-green-500 to-green-600 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10"></div>
            <div className="absolute inset-0 bg-white rounded-lg group-hover:opacity-0 transition-opacity duration-300 z-20"></div>
            <span className="relative text-gray-900 group-hover:text-white transition-colors duration-300 z-30">
              Enviar Formulario
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default Formulario2B7;