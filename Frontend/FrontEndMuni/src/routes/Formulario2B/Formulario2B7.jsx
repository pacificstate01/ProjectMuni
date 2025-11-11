import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import styles from "../../css/login.module.css";

const Formulario2B7 = () => {
  const navigate = useNavigate();
  
  const [presupuesto, setPresupuesto] = useState([
    { 
      categoria: 'Materiales Aseo y Oficina.', 
      items: [
        { detalle: '', cantidad: '', precioUnitario: '', valorTotal: '', montoAsignado: '', montoAprobado: '' }
      ] 
    },
    { 
      categoria: 'Insumos médicos y Afines.', 
      items: [
        { detalle: '', cantidad: '', precioUnitario: '', valorTotal: '', montoAsignado: '', montoAprobado: '' }
      ] 
    },
    { 
      categoria: 'Alimentación para Actividad.', 
      items: [
        { detalle: '', cantidad: '', precioUnitario: '', valorTotal: '', montoAsignado: '', montoAprobado: '' }
      ] 
    },
    { 
      categoria: 'Pasajes y Movilización.', 
      items: [
        { detalle: '', cantidad: '', precioUnitario: '', valorTotal: '', montoAsignado: '', montoAprobado: '' }
      ] 
    },
    { 
      categoria: 'Reparaciones y mejoras menores de la sede de funcionamiento.', 
      items: [
        { detalle: '', cantidad: '', precioUnitario: '', valorTotal: '', montoAsignado: '', montoAprobado: '' }
      ] 
    },
    { 
      categoria: 'Otros (especificar).', 
      items: [
        { detalle: '', cantidad: '', precioUnitario: '', valorTotal: '', montoAsignado: '', montoAprobado: '' }
      ] 
    }
  ]);

  const [justificacionServicios, setJustificacionServicios] = useState({ descripcion: '', archivos: [] });
  const [justificacionRemuneraciones, setJustificacionRemuneraciones] = useState({ descripcion: '', archivos: [] });

  // Validation functions
  const validateText = (value) => {
    return value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ0-9\s.,;:()\-_]/g, '');
  };

  const validateNumber = (value) => {
    const cleaned = value.replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');
    if (parts.length > 2) {
      return parts[0] + '.' + parts.slice(1).join('');
    }
    return cleaned;
  };

  const validateInteger = (value) => {
    // Only allow whole numbers for quantity
    return value.replace(/[^0-9]/g, '');
  };

  const formatCurrency = (value) => {
    if (!value) return '';
    const number = parseFloat(value);
    return isNaN(number) ? '' : number.toLocaleString('es-CL');
  };

  const parseCurrency = (value) => {
    return value.replace(/\./g, '');
  };

  const calculateValorTotal = (cantidad, precioUnitario) => {
    const cant = parseFloat(cantidad) || 0;
    const precio = parseFloat(precioUnitario) || 0;
    return (cant * precio).toString();
  };

  // Expose validation function to parent layout
  useEffect(() => {
    window.validateStep7 = validateForm;
    
    return () => {
      delete window.validateStep7;
    };
  }, [presupuesto, justificacionServicios, justificacionRemuneraciones]);

  const validateForm = () => {
    const hasEmptyDetails = presupuesto.some(categoria => 
      categoria.items.some(item => !item.detalle.trim())
    );

    if (hasEmptyDetails) {
      alert('Por favor, complete todos los detalles de los ítems del presupuesto.');
      return false;
    }

    if (!justificacionServicios.descripcion.trim() || !justificacionRemuneraciones.descripcion.trim()) {
      alert('Por favor, complete las descripciones de justificación de gastos.');
      return false;
    }

    return true;
  };

  const handleSiguiente = () => {
    if (validateForm()) {
      // Prepare data for backend
      const submissionData = {
        presupuesto: {
          categorias: presupuesto.map(categoria => ({
            nombre: categoria.categoria,
            items: categoria.items.map(item => ({
              detalle: item.detalle.trim(),
              cantidad: parseInt(item.cantidad) || 0,
              precioUnitario: parseFloat(item.precioUnitario) || 0,
              valorTotal: parseFloat(item.valorTotal) || 0,
              montoAsignado: parseFloat(item.montoAsignado) || 0,
              montoAprobado: parseFloat(item.montoAprobado) || 0
            })),
            subtotalValorTotal: calcularTotalCategoria(presupuesto.indexOf(categoria), 'valorTotal'),
            subtotalMontoAsignado: calcularTotalCategoria(presupuesto.indexOf(categoria), 'montoAsignado'),
            subtotalMontoAprobado: calcularTotalCategoria(presupuesto.indexOf(categoria), 'montoAprobado')
          })),
          totalGeneral: {
            valorTotal: calcularTotalGeneral('valorTotal'),
            montoAsignado: calcularTotalGeneral('montoAsignado'),
            montoAprobado: calcularTotalGeneral('montoAprobado')
          }
        },
        justificacionGastos: {
          servicios: {
            descripcion: justificacionServicios.descripcion.trim(),
            archivos: justificacionServicios.archivos.map(file => ({
              nombre: file.name,
              tipo: file.type,
              tamaño: file.size
            }))
          },
          remuneraciones: {
            descripcion: justificacionRemuneraciones.descripcion.trim(),
            archivos: justificacionRemuneraciones.archivos.map(file => ({
              nombre: file.name,
              tipo: file.type,
              tamaño: file.size
            }))
          }
        },
        timestamp: new Date().toISOString()
      };

      // Save to localStorage (temporary - replace with actual API call)
      const existingData = JSON.parse(localStorage.getItem('form2b_paso6') || '{}');
      const allData = { ...existingData, ...submissionData };
      localStorage.setItem('form2b_paso7', JSON.stringify(allData));
      
      console.log('Form data ready for backend:', submissionData);
      navigate('/menu');
    }
  };

  const handleAtras = () => {
    navigate('/form2b/paso6');
  };

  const handleItemChange = (categoriaIndex, itemIndex, field, value) => {
    const nuevoPresupuesto = [...presupuesto];
    
    if (field === 'detalle') {
      // Text validation for detail field
      nuevoPresupuesto[categoriaIndex].items[itemIndex][field] = validateText(value);
    } else if (field === 'cantidad') {
      // Integer validation for quantity
      nuevoPresupuesto[categoriaIndex].items[itemIndex][field] = validateInteger(value);
      
      // Recalculate valorTotal when quantity changes
      const cantidad = validateInteger(value);
      const precioUnitario = nuevoPresupuesto[categoriaIndex].items[itemIndex].precioUnitario;
      nuevoPresupuesto[categoriaIndex].items[itemIndex].valorTotal = calculateValorTotal(cantidad, precioUnitario);
    } else if (field === 'precioUnitario') {
      // Number validation for price
      const cleanedValue = validateNumber(value);
      nuevoPresupuesto[categoriaIndex].items[itemIndex][field] = cleanedValue;
      
      // Recalculate valorTotal when price changes
      const cantidad = nuevoPresupuesto[categoriaIndex].items[itemIndex].cantidad;
      nuevoPresupuesto[categoriaIndex].items[itemIndex].valorTotal = calculateValorTotal(cantidad, cleanedValue);
    } else {
      // Number validation for other numeric fields
      const cleanedValue = validateNumber(value);
      nuevoPresupuesto[categoriaIndex].items[itemIndex][field] = cleanedValue;
    }
    
    setPresupuesto(nuevoPresupuesto);
  };

  const handleJustificacionChange = (seccion, value) => {
    const cleanedValue = validateText(value);
    if (seccion === 'servicios') {
      setJustificacionServicios(prev => ({ ...prev, descripcion: cleanedValue }));
    } else {
      setJustificacionRemuneraciones(prev => ({ ...prev, descripcion: cleanedValue }));
    }
  };

  const agregarItem = (categoriaIndex) => {
    const nuevoPresupuesto = [...presupuesto];
    nuevoPresupuesto[categoriaIndex].items.push({
      detalle: '', cantidad: '', precioUnitario: '', valorTotal: '', montoAsignado: '', montoAprobado: ''
    });
    setPresupuesto(nuevoPresupuesto);
  };

  const eliminarItem = (categoriaIndex, itemIndex) => {
    const nuevoPresupuesto = [...presupuesto];
    if (nuevoPresupuesto[categoriaIndex].items.length > 1) {
      nuevoPresupuesto[categoriaIndex].items.splice(itemIndex, 1);
      setPresupuesto(nuevoPresupuesto);
    }
  };

  const calcularTotalCategoria = (categoriaIndex, campo) => {
    return presupuesto[categoriaIndex].items.reduce((total, item) => {
      const valor = parseFloat(item[campo]) || 0;
      return total + valor;
    }, 0);
  };

  const calcularTotalGeneral = (campo) => {
    return presupuesto.reduce((total, categoria) => {
      const subtotal = categoria.items.reduce((catTotal, item) => {
        const valor = parseFloat(item[campo]) || 0;
        return catTotal + valor;
      }, 0);
      return total + subtotal;
    }, 0);
  };

  const handleFileUpload = (seccion, field, files) => {
    const fileArray = Array.from(files);
    if (seccion === 'servicios') {
      setJustificacionServicios(prev => ({
        ...prev,
        [field]: [...prev[field], ...fileArray]
      }));
    } else {
      setJustificacionRemuneraciones(prev => ({
        ...prev,
        [field]: [...prev[field], ...fileArray]
      }));
    }
  };

  const removeFile = (seccion, field, index) => {
    if (seccion === 'servicios') {
      setJustificacionServicios(prev => ({
        ...prev,
        [field]: prev[field].filter((_, i) => i !== index)
      }));
    } else {
      setJustificacionRemuneraciones(prev => ({
        ...prev,
        [field]: prev[field].filter((_, i) => i !== index)
      }));
    }
  };

  return (
    <div data-step-validation="validateStep7" className="p-6">
      <div className="space-y-6">
        {/* 9. PRESUPUESTO Section */}
        <div className="border border-gray-300 rounded-lg overflow-hidden">
          <div className="bg-blue-800 text-white px-4 py-2">
            <h3 className="text-lg font-bold">9. PRESUPUESTO</h3>
          </div>
          <div className="p-6">
            {/* Introductory text */}
            <div className="mb-6">
              <p className="text-gray-700 mb-4 text-lg">
                El presupuesto asociado al proyecto debe ser acorde con los costos asociados a las actividades propuestas.
              </p>
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <div className="flex items-start">
                  <svg className="w-5 h-5 text-yellow-600 mr-2 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                  </svg>
                  <div>
                    <p className="text-yellow-800 font-semibold">
                      Recordar: Debe presentar tres (3) cotizaciones.
                    </p>
                    <p className="text-yellow-700 mt-1">
                      ¿Cuál es el monto total del proyecto? ¿En qué se va a gastar el financiamiento solicitado? ¿Cuáles son los gastos de operación del proyecto?
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Budget Table - Nested Structure */}
            <div className="space-y-6">
              {presupuesto.map((categoria, categoriaIndex) => (
                <div key={categoriaIndex} className="border border-gray-200 rounded-lg overflow-hidden">
                  {/* Category Header */}
                  <div className="bg-gray-100 px-6 py-3 border-b border-gray-200">
                    <h4 className="font-semibold text-gray-900 text-lg">{categoria.categoria}</h4>
                  </div>
                  
                  {/* Items Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left text-gray-500">
                      <thead className="text-xs text-gray-700 uppercase bg-gray-50">
                        <tr>
                          <th scope="col" className="px-6 py-3 font-semibold w-1/5">
                            DETALLE
                          </th>
                          <th scope="col" className="px-6 py-3 font-semibold w-20">
                            CANTIDAD
                          </th>
                          <th scope="col" className="px-6 py-3 font-semibold">
                            PRECIO UNITARIO
                          </th>
                          <th scope="col" className="px-6 py-3 font-semibold">
                            VALOR TOTAL
                          </th>
                          <th scope="col" className="px-6 py-3 font-semibold text-xs">
                            MONTO ASIGNADO COMISIÓN
                          </th>
                          <th scope="col" className="px-6 py-3 font-semibold text-xs">
                            MONTO APROBADO
                          </th>
                          <th scope="col" className="px-6 py-3 font-semibold w-20">
                            ACCIONES
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {categoria.items.map((item, itemIndex) => (
                          <tr key={itemIndex} className="bg-white border-b hover:bg-gray-50">
                            <td className="px-6 py-4">
                              <input
                                type="text"
                                value={item.detalle}
                                onChange={(e) => handleItemChange(categoriaIndex, itemIndex, 'detalle', e.target.value.replace(/[0-9]/g, ''))}
                                className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block p-2.5"
                                placeholder="Descripción del producto/servicio"
                                maxLength={200}
                              />
                            </td>
                            <td className="px-6 py-4">
                              <input
                                type="text"
                                value={item.cantidad}
                                onChange={(e) => handleItemChange(categoriaIndex, itemIndex, 'cantidad', e.target.value)}
                                className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block p-2.5 text-center"
                                placeholder="0"
                              />
                            </td>
                            <td className="px-6 py-4">
                              <div className="relative">
                                <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                                  <span className="text-gray-500">$</span>
                                </div>
                                <input
                                  type="text"
                                  value={formatCurrency(item.precioUnitario)}
                                  onChange={(e) => handleItemChange(categoriaIndex, itemIndex, 'precioUnitario', parseCurrency(e.target.value))}
                                  className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full pl-8 p-2.5"
                                  placeholder="0"
                                />
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <div className="relative">
                                <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                                  <span className="text-gray-500">$</span>
                                </div>
                                <input
                                  type="text"
                                  value={formatCurrency(item.valorTotal)}
                                  className="bg-gray-100 border border-gray-300 text-gray-900 text-sm rounded-lg block w-full pl-8 p-2.5"
                                  placeholder="0"
                                  readOnly
                                />
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <div className="relative">
                                <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                                  <span className="text-gray-500">$</span>
                                </div>
                                <input
                                  type="text"
                                  value={formatCurrency(item.montoAsignado)}
                                  onChange={(e) => handleItemChange(categoriaIndex, itemIndex, 'montoAsignado', parseCurrency(e.target.value))}
                                  className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full pl-8 p-2.5"
                                  placeholder="0"
                                />
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <div className="relative">
                                <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                                  <span className="text-gray-500">$</span>
                                </div>
                                <input
                                  type="text"
                                  value={formatCurrency(item.montoAprobado)}
                                  onChange={(e) => handleItemChange(categoriaIndex, itemIndex, 'montoAprobado', parseCurrency(e.target.value))}
                                  className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full pl-8 p-2.5"
                                  placeholder="0"
                                />
                              </div>
                            </td>
                            <td className="px-6 py-4 text-center">
                              <button
                                type="button"
                                onClick={() => eliminarItem(categoriaIndex, itemIndex)}
                                className="text-red-500 hover:text-red-700 p-1 rounded disabled:text-gray-300 disabled:cursor-not-allowed"
                                disabled={categoria.items.length === 1}
                                title="Eliminar ítem"
                              >
                                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                                </svg>
                              </button>
                            </td>
                          </tr>
                        ))}
                        
                        {/* Category Subtotal */}
                        <tr className="bg-gray-50 font-semibold text-gray-900">
                          <td className="px-6 py-4 text-right" colSpan="3">
                            SUBTOTAL {categoria.categoria}:
                          </td>
                          <td className="px-6 py-4">
                            ${calcularTotalCategoria(categoriaIndex, 'valorTotal').toLocaleString()}
                          </td>
                          <td className="px-6 py-4">
                            ${calcularTotalCategoria(categoriaIndex, 'montoAsignado').toLocaleString()}
                          </td>
                          <td className="px-6 py-4">
                            ${calcularTotalCategoria(categoriaIndex, 'montoAprobado').toLocaleString()}
                          </td>
                          <td className="px-6 py-4">
                            <button
                              type="button"
                              onClick={() => agregarItem(categoriaIndex)}
                              className="text-primary-600 hover:text-primary-700 p-1 rounded"
                              title="Agregar ítem"
                            >
                              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M10 5a1 1 0 011 1v3h3a1 1 0 110 2h-3v3a1 1 0 11-2 0v-3H6a1 1 0 110-2h3V6a1 1 0 011-1z" clipRule="evenodd" />
                              </svg>
                            </button>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
              
              {/* General Total */}
              <div className="bg-primary-50 border border-primary-200 rounded-lg p-4">
                <div className="flex justify-between items-center">
                  <span className="text-lg font-bold text-gray-900">TOTAL GENERAL DEL PROYECTO:</span>
                  <div className="text-right">
                    <div className="text-sm text-gray-600">Valor Total: <span className="font-bold text-lg text-gray-900">${calcularTotalGeneral('valorTotal').toLocaleString()}</span></div>
                    <div className="text-sm text-gray-600">Monto Asignado: <span className="font-bold text-lg text-gray-900">${calcularTotalGeneral('montoAsignado').toLocaleString()}</span></div>
                    <div className="text-sm text-gray-600">Monto Aprobado: <span className="font-bold text-lg text-gray-900">${calcularTotalGeneral('montoAprobado').toLocaleString()}</span></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Justificación de gastos section */}
        <div className="border border-gray-300 rounded-lg overflow-hidden">
          <div className="bg-blue-800 text-white px-4 py-2">
            <h3 className="text-lg font-bold">Justificación de gastos en prestación de servicios o contratación de personal remunerado</h3>
          </div>
          <div className="p-6 space-y-6">
            <p className="text-gray-600 text-sm">
              El monto y detalle deberá insertarse en el Ítem "Otros".
            </p>

            {/* 1. Gasto en prestación de servicios */}
            <div className="border border-gray-200 rounded-lg p-6 bg-gray-50">
              <h4 className="text-lg font-semibold text-gray-900 mb-4">1. Gasto en prestación de servicios (a honorarios)</h4>
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-4">
                <div className="flex items-start">
                  <svg className="w-5 h-5 text-yellow-600 mr-2 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                  </svg>
                  <p className="text-yellow-800 text-sm">
                    <strong>Recordar:</strong> Deberá adjuntar adicionalmente currículum vitae debidamente firmado y certificado de título, que deberá estar debidamente registrado y reconocido, si este ha sido obtenido en el extranjero.
                  </p>
                </div>
              </div>
              
              <div className="space-y-4">
                <div>
                  <label className="block mb-2 text-sm font-medium text-gray-900">Descripción de los gastos en prestación de servicios:</label>
                  <textarea
                    rows={4}
                    value={justificacionServicios.descripcion}
                    onChange={(e) => handleJustificacionChange('servicios', e.target.value)}
                    className="block p-2.5 w-full text-sm text-gray-900 bg-gray-50 rounded-lg border border-gray-300 focus:ring-primary-500 focus:border-primary-500"
                    placeholder="Describa los gastos en prestación de servicios..."
                    maxLength={1000}
                  />
                </div>

                <div>
                  <label className="block mb-2 text-sm font-medium text-gray-900">Documentos adjuntos (CV firmado, certificado de título, etc.):</label>
                  <div className="flex items-center justify-center w-full">
                    <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-gray-300 border-dashed rounded-lg cursor-pointer bg-gray-50 hover:bg-gray-100">
                      <div className="flex flex-col items-center justify-center pt-5 pb-6">
                        <svg className="w-8 h-8 mb-4 text-gray-500" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 20 16">
                          <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 13h3a3 3 0 0 0 0-6h-.025A5.56 5.56 0 0 0 16 6.5 5.5 5.5 0 0 0 5.207 5.021C5.137 5.017 5.071 5 5 5a4 4 0 0 0 0 8h2.167M10 15V6m0 0L8 8m2-2 2 2"/>
                        </svg>
                        <p className="mb-2 text-sm text-gray-500"><span className="font-semibold">Click para subir</span> o arrastrar y soltar</p>
                        <p className="text-xs text-gray-500">PDF, DOC, DOCX (MAX. 10MB cada uno)</p>
                      </div>
                      <input
                        type="file"
                        multiple
                        onChange={(e) => handleFileUpload('servicios', 'archivos', e.target.files)}
                        className="hidden"
                        accept=".pdf,.doc,.docx,.PDF,.DOC,.DOCX"
                      />
                    </label>
                  </div>
                  
                  {/* Show uploaded files */}
                  {justificacionServicios.archivos.length > 0 && (
                    <div className="mt-4 space-y-2">
                      <p className="text-sm font-medium text-gray-900">Archivos seleccionados:</p>
                      {justificacionServicios.archivos.map((file, index) => (
                        <div key={index} className="flex items-center justify-between bg-white px-4 py-3 rounded-lg border border-gray-200">
                          <div className="flex items-center">
                            <svg className="w-5 h-5 text-gray-400 mr-3" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
                            </svg>
                            <span className="text-sm text-gray-700">{file.name}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFile('servicios', 'archivos', index)}
                            className="text-red-500 hover:text-red-700 p-1 rounded"
                          >
                            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                            </svg>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 2. Gasto en pago de remuneraciones */}
            <div className="border border-gray-200 rounded-lg p-6 bg-gray-50">
              <h4 className="text-lg font-semibold text-gray-900 mb-4">2. Gasto en pago de remuneraciones</h4>
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-4">
                <div className="flex items-start">
                  <svg className="w-5 h-5 text-yellow-600 mr-2 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                  </svg>
                  <p className="text-yellow-800 text-sm">
                    <strong>Recordar:</strong> Deberá adjuntar adicionalmente contrato de trabajo, liquidaciones de sueldo y documentos que respalden el pago de las leyes sociales.
                  </p>
                </div>
              </div>
              
              <div className="space-y-4">
                <div>
                  <label className="block mb-2 text-sm font-medium text-gray-900">Descripción de los gastos en pago de remuneraciones:</label>
                  <textarea
                    rows={4}
                    value={justificacionRemuneraciones.descripcion}
                    onChange={(e) => handleJustificacionChange('remuneraciones', e.target.value)}
                    className="block p-2.5 w-full text-sm text-gray-900 bg-gray-50 rounded-lg border border-gray-300 focus:ring-primary-500 focus:border-primary-500"
                    placeholder="Describa los gastos en pago de remuneraciones..."
                    maxLength={1000}
                  />
                </div>

                <div>
                  <label className="block mb-2 text-sm font-medium text-gray-900">Documentos adjuntos (contrato, liquidaciones, etc.):</label>
                  <div className="flex items-center justify-center w-full">
                    <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-gray-300 border-dashed rounded-lg cursor-pointer bg-gray-50 hover:bg-gray-100">
                      <div className="flex flex-col items-center justify-center pt-5 pb-6">
                        <svg className="w-8 h-8 mb-4 text-gray-500" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 20 16">
                          <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 13h3a3 3 0 0 0 0-6h-.025A5.56 5.56 0 0 0 16 6.5 5.5 5.5 0 0 0 5.207 5.021C5.137 5.017 5.071 5 5 5a4 4 0 0 0 0 8h2.167M10 15V6m0 0L8 8m2-2 2 2"/>
                        </svg>
                        <p className="mb-2 text-sm text-gray-500"><span className="font-semibold">Click para subir</span> o arrastrar y soltar</p>
                        <p className="text-xs text-gray-500">PDF, DOC, DOCX (MAX. 10MB cada uno)</p>
                      </div>
                      <input
                        type="file"
                        multiple
                        onChange={(e) => handleFileUpload('remuneraciones', 'archivos', e.target.files)}
                        className="hidden"
                        accept=".pdf,.doc,.docx,.PDF,.DOC,.DOCX"
                      />
                    </label>
                  </div>
                  
                  {/* Show uploaded files */}
                  {justificacionRemuneraciones.archivos.length > 0 && (
                    <div className="mt-4 space-y-2">
                      <p className="text-sm font-medium text-gray-900">Archivos seleccionados:</p>
                      {justificacionRemuneraciones.archivos.map((file, index) => (
                        <div key={index} className="flex items-center justify-between bg-white px-4 py-3 rounded-lg border border-gray-200">
                          <div className="flex items-center">
                            <svg className="w-5 h-5 text-gray-400 mr-3" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
                            </svg>
                            <span className="text-sm text-gray-700">{file.name}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFile('remuneraciones', 'archivos', index)}
                            className="text-red-500 hover:text-red-700 p-1 rounded"
                          >
                            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                            </svg>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Buttons */}
        <div className="flex justify-between pt-6">
          <button
            onClick={handleAtras}
            className="px-6 py-3 text-sm font-medium text-gray-900 bg-white border border-gray-300 rounded-lg hover:bg-gray-100 focus:ring-4 focus:ring-primary-300 focus:outline-none"
          >
            Atrás
          </button>
          <button
            onClick={handleSiguiente}
            className="px-6 py-3 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700 focus:ring-4 focus:ring-green-300 focus:outline-none"
          >
            Enviar Formulario
          </button>
        </div>
      </div>
    </div>
  );
};

export default Formulario2B7;