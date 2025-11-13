import React, { useState, useEffect } from 'react';
import { useForm } from "../../context/numero_context";

const Formulario2B7 = () => {
  const { updateStepFormData, updateStepFile, getFormData } = useForm();
  
  const existingData = getFormData('form2B').paso7;

  // File upload limits
  const MAX_FILES_SERVICIOS = 10;
  const MAX_FILES_REMUNERACIONES = 10;
  const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

  const [localFormData, setLocalFormData] = useState({
    presupuesto: [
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
    ],
    justificacionServicios: { descripcion: '', archivos: [] },
    justificacionRemuneraciones: { descripcion: '', archivos: [] },
    ...existingData?.formData 
  });

  const [errors, setErrors] = useState({});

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

  // Expose validation to parent via event system
  useEffect(() => {
    const handleValidateStep = (event) => {
      if (event.detail.step === 'paso7') {
        const isValid = validateForm();
        
        const validationEvent = new CustomEvent('stepValidation', {
          detail: {
            step: 'paso7',
            isValid: isValid,
            errors: errors
          }
        });
        window.dispatchEvent(validationEvent);
      }
    };

    window.addEventListener('validateStep', handleValidateStep);
    return () => {
      window.removeEventListener('validateStep', handleValidateStep);
    };
  }, [localFormData, errors]);

  const validateForm = () => {
    const newErrors = {};

    // Validate ALL budget table fields
    localFormData.presupuesto.forEach((categoria, categoriaIndex) => {
      categoria.items.forEach((item, itemIndex) => {
        // Check every field in the budget row
        if (!item.detalle.trim()) {
          newErrors[`detalle_${categoriaIndex}_${itemIndex}`] = 'El detalle es obligatorio';
        }
        if (!item.cantidad.trim()) {
          newErrors[`cantidad_${categoriaIndex}_${itemIndex}`] = 'La cantidad es obligatoria';
        }
        if (!item.precioUnitario.trim()) {
          newErrors[`precioUnitario_${categoriaIndex}_${itemIndex}`] = 'El precio unitario es obligatorio';
        }
        if (!item.montoAsignado.trim()) {
          newErrors[`montoAsignado_${categoriaIndex}_${itemIndex}`] = 'El monto asignado es obligatorio';
        }
        if (!item.montoAprobado.trim()) {
          newErrors[`montoAprobado_${categoriaIndex}_${itemIndex}`] = 'El monto aprobado es obligatorio';
        }
        
        // Validate numeric fields are valid numbers
        if (item.cantidad && isNaN(parseFloat(item.cantidad))) {
          newErrors[`cantidad_${categoriaIndex}_${itemIndex}`] = 'La cantidad debe ser un número válido';
        }
        if (item.precioUnitario && isNaN(parseFloat(item.precioUnitario))) {
          newErrors[`precioUnitario_${categoriaIndex}_${itemIndex}`] = 'El precio unitario debe ser un número válido';
        }
        if (item.montoAsignado && isNaN(parseFloat(item.montoAsignado))) {
          newErrors[`montoAsignado_${categoriaIndex}_${itemIndex}`] = 'El monto asignado debe ser un número válido';
        }
        if (item.montoAprobado && isNaN(parseFloat(item.montoAprobado))) {
          newErrors[`montoAprobado_${categoriaIndex}_${itemIndex}`] = 'El monto aprobado debe ser un número válido';
        }
      });
    });

    // Validate justificaciones descriptions
    if (!localFormData.justificacionServicios.descripcion.trim()) {
      newErrors.justificacionServicios = 'La descripción de servicios es obligatoria';
    }

    if (!localFormData.justificacionRemuneraciones.descripcion.trim()) {
      newErrors.justificacionRemuneraciones = 'La descripción de remuneraciones es obligatoria';
    }

    // Validate file uploads are required
    if (localFormData.justificacionServicios.archivos.length === 0) {
      newErrors.archivosServicios = 'Debe adjuntar al menos un archivo para justificación de servicios';
    }

    if (localFormData.justificacionRemuneraciones.archivos.length === 0) {
      newErrors.archivosRemuneraciones = 'Debe adjuntar al menos un archivo para justificación de remuneraciones';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleItemChange = (categoriaIndex, itemIndex, field, value) => {
    const nuevoPresupuesto = [...localFormData.presupuesto];
    
    if (field === 'detalle') {
      nuevoPresupuesto[categoriaIndex].items[itemIndex][field] = validateText(value);
    } else if (field === 'cantidad') {
      nuevoPresupuesto[categoriaIndex].items[itemIndex][field] = validateInteger(value);
      
      // Recalculate valorTotal when quantity changes
      const cantidad = validateInteger(value);
      const precioUnitario = nuevoPresupuesto[categoriaIndex].items[itemIndex].precioUnitario;
      nuevoPresupuesto[categoriaIndex].items[itemIndex].valorTotal = calculateValorTotal(cantidad, precioUnitario);
    } else if (field === 'precioUnitario') {
      const cleanedValue = validateNumber(value);
      nuevoPresupuesto[categoriaIndex].items[itemIndex][field] = cleanedValue;
      
      // Recalculate valorTotal when price changes
      const cantidad = nuevoPresupuesto[categoriaIndex].items[itemIndex].cantidad;
      nuevoPresupuesto[categoriaIndex].items[itemIndex].valorTotal = calculateValorTotal(cantidad, cleanedValue);
    } else {
      const cleanedValue = validateNumber(value);
      nuevoPresupuesto[categoriaIndex].items[itemIndex][field] = cleanedValue;
    }
    
    const newFormData = {
      ...localFormData,
      presupuesto: nuevoPresupuesto
    };
    
    setLocalFormData(newFormData);
    updateStepFormData('form2B', 'paso7', 'presupuesto', nuevoPresupuesto);

    // Clear errors for this field
    const errorKey = `${field}_${categoriaIndex}_${itemIndex}`;
    if (errors[errorKey]) {
      setErrors(prev => ({
        ...prev,
        [errorKey]: ''
      }));
    }
  };

  const handleJustificacionChange = (seccion, value) => {
    const cleanedValue = validateText(value);
    const newJustificacion = {
      ...localFormData[seccion],
      descripcion: cleanedValue
    };
    
    const newFormData = {
      ...localFormData,
      [seccion]: newJustificacion
    };
    
    setLocalFormData(newFormData);
    updateStepFormData('form2B', 'paso7', seccion, newJustificacion);

    // Clear errors
    if (errors[seccion]) {
      setErrors(prev => ({
        ...prev,
        [seccion]: ''
      }));
    }
  };

  // FILE UPLOAD FUNCTIONALITY WITH LIMITS
  const handleFileUpload = (seccion, files) => {
    let fileArray = Array.from(files);
    
    // Get current file count and max allowed
    const currentFiles = localFormData[seccion].archivos.length;
    const maxFiles = seccion === 'justificacionServicios' ? MAX_FILES_SERVICIOS : MAX_FILES_REMUNERACIONES;
    
    // Check if adding these files would exceed the limit
    if (currentFiles + fileArray.length > maxFiles) {
      alert(`No puede subir más de ${maxFiles} archivos para esta sección. Ya tiene ${currentFiles} archivos subidos.`);
      return;
    }
    
    // Validate file sizes
    const oversizedFiles = fileArray.filter(file => file.size > MAX_FILE_SIZE);
    if (oversizedFiles.length > 0) {
      alert(`Algunos archivos exceden el tamaño máximo de 10MB: ${oversizedFiles.map(f => f.name).join(', ')}`);
      // Only proceed with files that are within size limit
      fileArray = fileArray.filter(file => file.size <= MAX_FILE_SIZE);
    }
    
    // If no valid files after filtering, return
    if (fileArray.length === 0) return;
    
    const newArchivos = [...localFormData[seccion].archivos, ...fileArray];
    
    const newJustificacion = {
      ...localFormData[seccion],
      archivos: newArchivos
    };
    
    const newFormData = {
      ...localFormData,
      [seccion]: newJustificacion
    };
    
    setLocalFormData(newFormData);
    updateStepFormData('form2B', 'paso7', seccion, newJustificacion);

    // Also update files in context if needed
    fileArray.forEach((file, index) => {
      updateStepFile('form2B', 'paso7', `${seccion}_archivo_${currentFiles + index}`, file);
    });

    // Clear file upload errors
    const errorKey = seccion === 'justificacionServicios' ? 'archivosServicios' : 'archivosRemuneraciones';
    if (errors[errorKey]) {
      setErrors(prev => ({
        ...prev,
        [errorKey]: ''
      }));
    }
  };

  const removeFile = (seccion, index) => {
    const newArchivos = localFormData[seccion].archivos.filter((_, i) => i !== index);
    
    const newJustificacion = {
      ...localFormData[seccion],
      archivos: newArchivos
    };
    
    const newFormData = {
      ...localFormData,
      [seccion]: newJustificacion
    };
    
    setLocalFormData(newFormData);
    updateStepFormData('form2B', 'paso7', seccion, newJustificacion);
  };

  const agregarItem = (categoriaIndex) => {
    const nuevoPresupuesto = [...localFormData.presupuesto];
    nuevoPresupuesto[categoriaIndex].items.push({
      detalle: '', cantidad: '', precioUnitario: '', valorTotal: '', montoAsignado: '', montoAprobado: ''
    });
    
    const newFormData = {
      ...localFormData,
      presupuesto: nuevoPresupuesto
    };
    
    setLocalFormData(newFormData);
    updateStepFormData('form2B', 'paso7', 'presupuesto', nuevoPresupuesto);
  };

  const eliminarItem = (categoriaIndex, itemIndex) => {
    const nuevoPresupuesto = [...localFormData.presupuesto];
    if (nuevoPresupuesto[categoriaIndex].items.length > 1) {
      nuevoPresupuesto[categoriaIndex].items.splice(itemIndex, 1);
      
      const newFormData = {
        ...localFormData,
        presupuesto: nuevoPresupuesto
      };
      
      setLocalFormData(newFormData);
      updateStepFormData('form2B', 'paso7', 'presupuesto', nuevoPresupuesto);
    }
  };

  const calcularTotalCategoria = (categoriaIndex, campo) => {
    return localFormData.presupuesto[categoriaIndex].items.reduce((total, item) => {
      const valor = parseFloat(item[campo]) || 0;
      return total + valor;
    }, 0);
  };

  const calcularTotalGeneral = (campo) => {
    return localFormData.presupuesto.reduce((total, categoria) => {
      const subtotal = categoria.items.reduce((catTotal, item) => {
        const valor = parseFloat(item[campo]) || 0;
        return catTotal + valor;
      }, 0);
      return total + subtotal;
    }, 0);
  };

  const getError = (field, categoriaIndex = null, itemIndex = null) => {
    if (categoriaIndex !== null && itemIndex !== null) {
      return errors[`${field}_${categoriaIndex}_${itemIndex}`];
    }
    return errors[field];
  };

  return (
    <div className="p-6">
      <div className="space-y-6">
        {/* 9. PRESUPUESTO Section */}
        <div className="border border-gray-300 rounded-lg overflow-hidden">
          <div className="bg-blue-800 text-white px-4 py-2">
            <h3 className="text-lg font-bold">9. PRESUPUESTO</h3>
          </div>
          <div className="p-6">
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

            {/* Budget Table */}
            <div className="space-y-6">
              {localFormData.presupuesto.map((categoria, categoriaIndex) => (
                <div key={categoriaIndex} className="border border-gray-200 rounded-lg overflow-hidden">
                  <div className="bg-gray-100 px-6 py-3 border-b border-gray-200">
                    <h4 className="font-semibold text-gray-900 text-lg">{categoria.categoria}</h4>
                  </div>
                  
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left text-gray-500">
                      <thead className="text-xs text-gray-700 uppercase bg-gray-50">
                        <tr>
                          <th scope="col" className="px-6 py-3 font-semibold w-1/5">DETALLE</th>
                          <th scope="col" className="px-6 py-3 font-semibold w-20">CANTIDAD</th>
                          <th scope="col" className="px-6 py-3 font-semibold">PRECIO UNITARIO</th>
                          <th scope="col" className="px-6 py-3 font-semibold">VALOR TOTAL</th>
                          <th scope="col" className="px-6 py-3 font-semibold text-xs">MONTO ASIGNADO COMISIÓN</th>
                          <th scope="col" className="px-6 py-3 font-semibold text-xs">MONTO APROBADO</th>
                          <th scope="col" className="px-6 py-3 font-semibold w-20">ACCIONES</th>
                        </tr>
                      </thead>
                      <tbody>
                        {categoria.items.map((item, itemIndex) => (
                          <tr key={itemIndex} className="bg-white border-b hover:bg-gray-50">
                            <td className="px-6 py-4">
                              <input
                                type="text"
                                value={item.detalle}
                                onChange={(e) => handleItemChange(categoriaIndex, itemIndex, 'detalle', e.target.value)}
                                className={`w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block p-2.5 ${
                                  getError('detalle', categoriaIndex, itemIndex) ? 'border-red-500' : ''
                                }`}
                                placeholder="Descripción del producto/servicio"
                                maxLength={200}
                                style={{ color: "#000" }}
                              />
                              {getError('detalle', categoriaIndex, itemIndex) && (
                                <p className="text-red-500 text-xs mt-1">{getError('detalle', categoriaIndex, itemIndex)}</p>
                              )}
                            </td>
                            <td className="px-6 py-4">
                              <input
                                type="text"
                                value={item.cantidad}
                                onChange={(e) => handleItemChange(categoriaIndex, itemIndex, 'cantidad', e.target.value)}
                                className={`w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block p-2.5 text-center ${
                                  getError('cantidad', categoriaIndex, itemIndex) ? 'border-red-500' : ''
                                }`}
                                placeholder="0"
                                style={{ color: "#000" }}
                              />
                              {getError('cantidad', categoriaIndex, itemIndex) && (
                                <p className="text-red-500 text-xs mt-1">{getError('cantidad', categoriaIndex, itemIndex)}</p>
                              )}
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
                                  className={`bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full pl-8 p-2.5 ${
                                    getError('precioUnitario', categoriaIndex, itemIndex) ? 'border-red-500' : ''
                                  }`}
                                  placeholder="0"
                                  style={{ color: "#000" }}
                                />
                              </div>
                              {getError('precioUnitario', categoriaIndex, itemIndex) && (
                                <p className="text-red-500 text-xs mt-1">{getError('precioUnitario', categoriaIndex, itemIndex)}</p>
                              )}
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
                                  style={{ color: "#000" }}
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
                                  className={`bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full pl-8 p-2.5 ${
                                    getError('montoAsignado', categoriaIndex, itemIndex) ? 'border-red-500' : ''
                                  }`}
                                  placeholder="0"
                                  style={{ color: "#000" }}
                                />
                              </div>
                              {getError('montoAsignado', categoriaIndex, itemIndex) && (
                                <p className="text-red-500 text-xs mt-1">{getError('montoAsignado', categoriaIndex, itemIndex)}</p>
                              )}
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
                                  className={`bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full pl-8 p-2.5 ${
                                    getError('montoAprobado', categoriaIndex, itemIndex) ? 'border-red-500' : ''
                                  }`}
                                  placeholder="0"
                                  style={{ color: "#000" }}
                                />
                              </div>
                              {getError('montoAprobado', categoriaIndex, itemIndex) && (
                                <p className="text-red-500 text-xs mt-1">{getError('montoAprobado', categoriaIndex, itemIndex)}</p>
                              )}
                            </td>
                            <td className="px-6 py-4 text-center">
                              <button
                                type="button"
                                onClick={() => eliminarItem(categoriaIndex, itemIndex)}
                                className="text-red-500 hover:text-red-700 p-1 rounded disabled:text-gray-300 disabled:cursor-not-allowed"
                                disabled={categoria.items.length === 1}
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
                          <td className="px-6 py-4 text-right" colSpan="3">SUBTOTAL {categoria.categoria}:</td>
                          <td className="px-6 py-4">${calcularTotalCategoria(categoriaIndex, 'valorTotal').toLocaleString()}</td>
                          <td className="px-6 py-4">${calcularTotalCategoria(categoriaIndex, 'montoAsignado').toLocaleString()}</td>
                          <td className="px-6 py-4">${calcularTotalCategoria(categoriaIndex, 'montoAprobado').toLocaleString()}</td>
                          <td className="px-6 py-4">
                            <button
                              type="button"
                              onClick={() => agregarItem(categoriaIndex)}
                              className="text-primary-600 hover:text-primary-700 p-1 rounded"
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
                  <label className="block mb-2 text-sm font-medium text-gray-900">
                    Descripción de los gastos en prestación de servicios:
                    <span className="text-red-500 ml-1">*</span>
                  </label>
                  <textarea
                    rows={4}
                    value={localFormData.justificacionServicios.descripcion}
                    onChange={(e) => handleJustificacionChange('justificacionServicios', e.target.value)}
                    className={`block p-2.5 w-full text-sm bg-gray-50 rounded-lg border focus:ring-primary-500 focus:border-primary-500 ${
                      getError('justificacionServicios') ? 'border-red-500' : 'border-gray-300'
                    }`}
                    placeholder="Describa los gastos en prestación de servicios..."
                    maxLength={1000}
                    style={{ color: "#000" }}
                  />
                  {getError('justificacionServicios') && (
                    <p className="text-red-500 text-xs mt-1">{getError('justificacionServicios')}</p>
                  )}
                </div>

                {/* File upload section */}
                <div>
                  <label className="block mb-2 text-sm font-medium text-gray-900">
                    Documentos adjuntos (CV firmado, certificado de título, etc.):
                    <span className="text-red-500 ml-1">*</span>
                    <span className="text-sm text-gray-500 ml-2">
                      (Máximo {MAX_FILES_SERVICIOS} archivos, {MAX_FILE_SIZE / 1024 / 1024}MB cada uno)
                    </span>
                  </label>
                  <div className="flex items-center justify-center w-full">
                    <label className={`flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-lg cursor-pointer hover:bg-gray-100 ${
                      getError('archivosServicios') ? 'border-red-500 bg-red-50' : 'border-gray-300 bg-gray-50'
                    } ${localFormData.justificacionServicios.archivos.length >= MAX_FILES_SERVICIOS ? 'opacity-50 cursor-not-allowed' : ''}`}>
                      <div className="flex flex-col items-center justify-center pt-5 pb-6">
                        <svg className="w-8 h-8 mb-4 text-gray-500" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 20 16">
                          <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 13h3a3 3 0 0 0 0-6h-.025A5.56 5.56 0 0 0 16 6.5 5.5 5.5 0 0 0 5.207 5.021C5.137 5.017 5.071 5 5 5a4 4 0 0 0 0 8h2.167M10 15V6m0 0L8 8m2-2 2 2"/>
                        </svg>
                        <p className="mb-2 text-sm text-gray-500">
                          <span className="font-semibold">Click para subir</span> o arrastrar y soltar
                        </p>
                        <p className="text-xs text-gray-500">
                          Máximo {MAX_FILES_SERVICIOS} archivos • PDF, DOC, DOCX • {MAX_FILE_SIZE / 1024 / 1024}MB c/u
                        </p>
                        {localFormData.justificacionServicios.archivos.length > 0 && (
                          <p className="text-xs text-green-600 mt-1">
                            {localFormData.justificacionServicios.archivos.length}/{MAX_FILES_SERVICIOS} archivos subidos
                          </p>
                        )}
                      </div>
                      <input
                        type="file"
                        multiple
                        onChange={(e) => handleFileUpload('justificacionServicios', e.target.files)}
                        className="hidden"
                        accept=".pdf,.doc,.docx,.PDF,.DOC,.DOCX"
                        disabled={localFormData.justificacionServicios.archivos.length >= MAX_FILES_SERVICIOS}
                      />
                    </label>
                  </div>
                  
                  {/* File count and limit */}
                  <div className="flex justify-between items-center mt-2">
                    <span className="text-sm text-gray-500">
                      Archivos: {localFormData.justificacionServicios.archivos.length}/{MAX_FILES_SERVICIOS}
                    </span>
                    {localFormData.justificacionServicios.archivos.length >= MAX_FILES_SERVICIOS && (
                      <span className="text-sm text-red-500">Límite alcanzado</span>
                    )}
                  </div>
                  
                  {getError('archivosServicios') && (
                    <p className="text-red-500 text-xs mt-1">{getError('archivosServicios')}</p>
                  )}
                  
                  {/* Show uploaded files */}
                  {localFormData.justificacionServicios.archivos.length > 0 && (
                    <div className="mt-4 space-y-2">
                      <p className="text-sm font-medium text-gray-900">Archivos seleccionados:</p>
                      {localFormData.justificacionServicios.archivos.map((file, index) => (
                        <div key={index} className="flex items-center justify-between bg-white px-4 py-3 rounded-lg border border-gray-200">
                          <div className="flex items-center">
                            <svg className="w-5 h-5 text-gray-400 mr-3" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
                            </svg>
                            <span className="text-sm text-gray-700">{file.name}</span>
                            <span className="text-xs text-gray-500 ml-2">
                              ({(file.size / 1024 / 1024).toFixed(2)} MB)
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFile('justificacionServicios', index)}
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
                  <label className="block mb-2 text-sm font-medium text-gray-900">
                    Descripción de los gastos en pago de remuneraciones:
                    <span className="text-red-500 ml-1">*</span>
                  </label>
                  <textarea
                    rows={4}
                    value={localFormData.justificacionRemuneraciones.descripcion}
                    onChange={(e) => handleJustificacionChange('justificacionRemuneraciones', e.target.value)}
                    className={`block p-2.5 w-full text-sm bg-gray-50 rounded-lg border focus:ring-primary-500 focus:border-primary-500 ${
                      getError('justificacionRemuneraciones') ? 'border-red-500' : 'border-gray-300'
                    }`}
                    placeholder="Describa los gastos en pago de remuneraciones..."
                    maxLength={1000}
                    style={{ color: "#000" }}
                  />
                  {getError('justificacionRemuneraciones') && (
                    <p className="text-red-500 text-xs mt-1">{getError('justificacionRemuneraciones')}</p>
                  )}
                </div>

                {/* File upload section */}
                <div>
                  <label className="block mb-2 text-sm font-medium text-gray-900">
                    Documentos adjuntos (contrato, liquidaciones, etc.):
                    <span className="text-red-500 ml-1">*</span>
                    <span className="text-sm text-gray-500 ml-2">
                      (Máximo {MAX_FILES_REMUNERACIONES} archivos, {MAX_FILE_SIZE / 1024 / 1024}MB cada uno)
                    </span>
                  </label>
                  <div className="flex items-center justify-center w-full">
                    <label className={`flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-lg cursor-pointer hover:bg-gray-100 ${
                      getError('archivosRemuneraciones') ? 'border-red-500 bg-red-50' : 'border-gray-300 bg-gray-50'
                    } ${localFormData.justificacionRemuneraciones.archivos.length >= MAX_FILES_REMUNERACIONES ? 'opacity-50 cursor-not-allowed' : ''}`}>
                      <div className="flex flex-col items-center justify-center pt-5 pb-6">
                        <svg className="w-8 h-8 mb-4 text-gray-500" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 20 16">
                          <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 13h3a3 3 0 0 0 0-6h-.025A5.56 5.56 0 0 0 16 6.5 5.5 5.5 0 0 0 5.207 5.021C5.137 5.017 5.071 5 5 5a4 4 0 0 0 0 8h2.167M10 15V6m0 0L8 8m2-2 2 2"/>
                        </svg>
                        <p className="mb-2 text-sm text-gray-500">
                          <span className="font-semibold">Click para subir</span> o arrastrar y soltar
                        </p>
                        <p className="text-xs text-gray-500">
                          Máximo {MAX_FILES_REMUNERACIONES} archivos • PDF, DOC, DOCX • {MAX_FILE_SIZE / 1024 / 1024}MB c/u
                        </p>
                        {localFormData.justificacionRemuneraciones.archivos.length > 0 && (
                          <p className="text-xs text-green-600 mt-1">
                            {localFormData.justificacionRemuneraciones.archivos.length}/{MAX_FILES_REMUNERACIONES} archivos subidos
                          </p>
                        )}
                      </div>
                      <input
                        type="file"
                        multiple
                        onChange={(e) => handleFileUpload('justificacionRemuneraciones', e.target.files)}
                        className="hidden"
                        accept=".pdf,.doc,.docx,.PDF,.DOC,.DOCX"
                        disabled={localFormData.justificacionRemuneraciones.archivos.length >= MAX_FILES_REMUNERACIONES}
                      />
                    </label>
                  </div>
                  
                  {/* File count and limit */}
                  <div className="flex justify-between items-center mt-2">
                    <span className="text-sm text-gray-500">
                      Archivos: {localFormData.justificacionRemuneraciones.archivos.length}/{MAX_FILES_REMUNERACIONES}
                    </span>
                    {localFormData.justificacionRemuneraciones.archivos.length >= MAX_FILES_REMUNERACIONES && (
                      <span className="text-sm text-red-500">Límite alcanzado</span>
                    )}
                  </div>
                  
                  {getError('archivosRemuneraciones') && (
                    <p className="text-red-500 text-xs mt-1">{getError('archivosRemuneraciones')}</p>
                  )}
                  
                  {/* Show uploaded files */}
                  {localFormData.justificacionRemuneraciones.archivos.length > 0 && (
                    <div className="mt-4 space-y-2">
                      <p className="text-sm font-medium text-gray-900">Archivos seleccionados:</p>
                      {localFormData.justificacionRemuneraciones.archivos.map((file, index) => (
                        <div key={index} className="flex items-center justify-between bg-white px-4 py-3 rounded-lg border border-gray-200">
                          <div className="flex items-center">
                            <svg className="w-5 h-5 text-gray-400 mr-3" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
                            </svg>
                            <span className="text-sm text-gray-700">{file.name}</span>
                            <span className="text-xs text-gray-500 ml-2">
                              ({(file.size / 1024 / 1024).toFixed(2)} MB)
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFile('justificacionRemuneraciones', index)}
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

        {/* Note: Navigation buttons are now handled by the parent Form2BLayout */}
        <div className="text-center text-gray-600 text-sm">
          <p>Use los botones "Siguiente" y "Atrás" en la parte inferior del formulario para navegar</p>
        </div>
      </div>
    </div>
  );
};

export default Formulario2B7;