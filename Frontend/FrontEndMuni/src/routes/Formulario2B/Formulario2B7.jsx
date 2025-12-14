import React, { useState, useEffect } from "react";
import { useForm } from "../../context/numero_context";
import { useNavigate, useOutletContext } from "react-router-dom";
const Formulario2B7 = () => {
  const { updateStepFormData, updateStepFile, getFormData } = useForm();
  const existingData = getFormData("form2B").paso7;
  const existingFormData = existingData.formData || {};
  const contextFiles = existingData.files || {};

  const getNewFilesForSection = (sectionPrefix) => {
    return Object.keys(contextFiles)
      // Fix for "file is null" error: Ensure file exists before mapping
      .filter((key) => key.startsWith(sectionPrefix) && contextFiles[key]) 
      .map((key) => ({ key, file: contextFiles[key] }));
  };
  const { concursoId } = useOutletContext();
  const MAX_FILES_SERVICIOS = 10;
  const MAX_FILES_REMUNERACIONES = 10;
  const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
  const [localFormData, setLocalFormData] = useState({
    concurso_id: concursoId,
    presupuesto: [
      {
        categoria: "Materiales Aseo y Oficina.",
        items: [
          {
            detalle: "",
            cantidad: "",
            precioUnitario: "",
            valorTotal: "",
            montoAsignado: "",
            montoAprobado: "",
          },
        ],
      },
      {
        categoria: "Insumos médicos y Afines.",
        items: [
          {
            detalle: "",
            cantidad: "",
            precioUnitario: "",
            valorTotal: "",
            montoAsignado: "",
            montoAprobado: "",
          },
        ],
      },
      {
        categoria: "Alimentación para Actividad.",
        items: [
          {
            detalle: "",
            cantidad: "",
            precioUnitario: "",
            valorTotal: "",
            montoAsignado: "",
            montoAprobado: "",
          },
        ],
      },
      {
        categoria: "Pasajes y Movilización.",
        items: [
          {
            detalle: "",
            cantidad: "",
            precioUnitario: "",
            valorTotal: "",
            montoAsignado: "",
            montoAprobado: "",
          },
        ],
      },
      {
        categoria:
          "Reparaciones y mejoras menores de la sede de funcionamiento.",
        items: [
          {
            detalle: "",
            cantidad: "",
            precioUnitario: "",
            valorTotal: "",
            montoAsignado: "",
            montoAprobado: "",
          },
        ],
      },
      {
        categoria: "Otros (especificar).",
        items: [
          {
            detalle: "",
            cantidad: "",
            precioUnitario: "",
            valorTotal: "",
            montoAsignado: "",
            montoAprobado: "",
          },
        ],
      },
    ],
    justificacionServicios: { descripcion: "", archivos: [] },
    justificacionRemuneraciones: { descripcion: "", archivos: [] },
    ...existingData?.formData,
  });

  useEffect(() => {
    if (concursoId) {
      console.log("Concurso ID in Formulario2B5:", concursoId);
      setLocalFormData((prev) => ({
        ...prev,
        concurso_id: concursoId,
      }));
      updateStepFormData("form2B", "paso5", "concurso_id", concursoId);
    }
  }, [concursoId]);
  const [errors, setErrors] = useState({});

  const validateText = (value) => {
    return value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ0-9\s.,;:()\-_]/g, "");
  };

  const validateNumber = (value) => {
    const cleaned = value.replace(/[^0-9.]/g, "");
    const parts = cleaned.split(".");
    if (parts.length > 2) {
      return parts[0] + "." + parts.slice(1).join("");
    }
    return cleaned;
  };

  const validateInteger = (value) => {
    return value.replace(/[^0-9]/g, "");
  };

  const formatCurrency = (value) => {
    if (!value) return "";
    const number = parseFloat(value);
    return isNaN(number) ? "" : number.toLocaleString("es-CL");
  };

  const parseCurrency = (value) => {
    return value.replace(/\./g, "");
  };

  const calculateValorTotal = (cantidad, precioUnitario) => {
    const cant = parseFloat(cantidad) || 0;
    const precio = parseFloat(precioUnitario) || 0;
    return (cant * precio).toString();
  };

  useEffect(() => {
    const handleValidateStep = (event) => {
      if (event.detail.step === "paso7") {
        const isValid = validateForm();

        const validationEvent = new CustomEvent("stepValidation", {
          detail: {
            step: "paso7",
            isValid: isValid,
            errors: errors,
          },
        });
        window.dispatchEvent(validationEvent);
      }
    };

    window.addEventListener("validateStep", handleValidateStep);
    return () => {
      window.removeEventListener("validateStep", handleValidateStep);
    };
  }, [localFormData, errors]);

  const validateForm = () => {
    const newErrors = {};
    if (!concursoId) {
      newErrors.concurso_id = "ID del concurso no encontrado";
    }
    localFormData.presupuesto.forEach((categoria, categoriaIndex) => {
      categoria.items.forEach((item, itemIndex) => {
        if (!item.detalle.trim()) {
          newErrors[`detalle_${categoriaIndex}_${itemIndex}`] =
            "El detalle es obligatorio";
        }
        if (!item.cantidad.trim()) {
          newErrors[`cantidad_${categoriaIndex}_${itemIndex}`] =
            "La cantidad es obligatoria";
        }
        if (!item.precioUnitario.trim()) {
          newErrors[`precioUnitario_${categoriaIndex}_${itemIndex}`] =
            "El precio unitario es obligatorio";
        }
        if (!item.montoAsignado.trim()) {
          newErrors[`montoAsignado_${categoriaIndex}_${itemIndex}`] =
            "El monto asignado es obligatorio";
        }
        if (!item.montoAprobado.trim()) {
          newErrors[`montoAprobado_${categoriaIndex}_${itemIndex}`] =
            "El monto aprobado es obligatorio";
        }

        // Validate numeric fields are valid numbers
        if (item.cantidad && isNaN(parseFloat(item.cantidad))) {
          newErrors[`cantidad_${categoriaIndex}_${itemIndex}`] =
            "La cantidad debe ser un número válido";
        }
        if (item.precioUnitario && isNaN(parseFloat(item.precioUnitario))) {
          newErrors[`precioUnitario_${categoriaIndex}_${itemIndex}`] =
            "El precio unitario debe ser un número válido";
        }
        if (item.montoAsignado && isNaN(parseFloat(item.montoAsignado))) {
          newErrors[`montoAsignado_${categoriaIndex}_${itemIndex}`] =
            "El monto asignado debe ser un número válido";
        }
        if (item.montoAprobado && isNaN(parseFloat(item.montoAprobado))) {
          newErrors[`montoAprobado_${categoriaIndex}_${itemIndex}`] =
            "El monto aprobado debe ser un número válido";
        }
      });
    });

    // Validate justificaciones descriptions
    if (!localFormData.justificacionServicios.descripcion.trim()) {
      newErrors.justificacionServicios =
        "La descripción de servicios es obligatoria";
    }

    if (!localFormData.justificacionRemuneraciones.descripcion.trim()) {
      newErrors.justificacionRemuneraciones =
        "La descripción de remuneraciones es obligatoria";
    }

    // Validate file uploads are required
    if (localFormData.justificacionServicios.archivos.length === 0) {
      newErrors.archivosServicios =
        "Debe adjuntar al menos un archivo para justificación de servicios";
    }

    if (localFormData.justificacionRemuneraciones.archivos.length === 0) {
      newErrors.archivosRemuneraciones =
        "Debe adjuntar al menos un archivo para justificación de remuneraciones";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleItemChange = (categoriaIndex, itemIndex, field, value) => {
    const nuevoPresupuesto = [...localFormData.presupuesto];

    if (field === "detalle") {
      nuevoPresupuesto[categoriaIndex].items[itemIndex][field] =
        validateText(value);
    } else if (field === "cantidad") {
      nuevoPresupuesto[categoriaIndex].items[itemIndex][field] =
        validateInteger(value);

      // Recalculate valorTotal when quantity changes
      const cantidad = validateInteger(value);
      const precioUnitario =
        nuevoPresupuesto[categoriaIndex].items[itemIndex].precioUnitario;
      nuevoPresupuesto[categoriaIndex].items[itemIndex].valorTotal =
        calculateValorTotal(cantidad, precioUnitario);
    } else if (field === "precioUnitario") {
      const cleanedValue = validateNumber(value);
      nuevoPresupuesto[categoriaIndex].items[itemIndex][field] = cleanedValue;

      // Recalculate valorTotal when price changes
      const cantidad =
        nuevoPresupuesto[categoriaIndex].items[itemIndex].cantidad;
      nuevoPresupuesto[categoriaIndex].items[itemIndex].valorTotal =
        calculateValorTotal(cantidad, cleanedValue);
    } else {
      const cleanedValue = validateNumber(value);
      nuevoPresupuesto[categoriaIndex].items[itemIndex][field] = cleanedValue;
    }

    const newFormData = {
      ...localFormData,
      presupuesto: nuevoPresupuesto,
    };

    setLocalFormData(newFormData);
    updateStepFormData("form2B", "paso7", "presupuesto", nuevoPresupuesto);

    const errorKey = `${field}_${categoriaIndex}_${itemIndex}`;
    if (errors[errorKey]) {
      setErrors((prev) => ({
        ...prev,
        [errorKey]: "",
      }));
    }
  };

  const handleJustificacionChange = (seccion, value) => {
    const cleanedValue = validateText(value);
    const newJustificacion = {
      ...localFormData[seccion],
      descripcion: cleanedValue,
    };

    const newFormData = {
      ...localFormData,
      [seccion]: newJustificacion,
    };

    setLocalFormData(newFormData);
    updateStepFormData("form2B", "paso7", seccion, newJustificacion);

    if (errors[seccion]) {
      setErrors((prev) => ({
        ...prev,
        [seccion]: "",
      }));
    }
  };

  const handleFileUpload = (seccion, files) => {
    const sectionPrefix =
      seccion === "justificacionServicios"
        ? "servicios_file"
        : "remuneraciones_file";
    const maxFiles =
      seccion === "justificacionServicios"
        ? MAX_FILES_SERVICIOS
        : MAX_FILES_REMUNERACIONES;

    // Count Total (Saved URLs + New Files)
    const savedCount = localFormData[seccion].archivos.length;
    const currentNewFiles = getNewFilesForSection(sectionPrefix);

    const fileArray = Array.from(files);

    if (savedCount + currentNewFiles.length + fileArray.length > maxFiles) {
      alert(`Límite de archivos excedido. Máximo: ${maxFiles}`);
      return;
    }

    fileArray.forEach((file) => {
      if (file.size > MAX_FILE_SIZE) {
        alert(`El archivo ${file.name} excede 10MB`);
        return;
      }
      // Generate Unique Key so files don't overwrite each other
      const uniqueKey = `${sectionPrefix}_${Date.now()}_${Math.random()
        .toString(36)
        .substr(2, 5)}`;
      updateStepFile("form2B", "paso7", uniqueKey, file);
    });

    // Clear error
    const errorKey =
      seccion === "justificacionServicios"
        ? "archivosServicios"
        : "archivosRemuneraciones";
    if (errors[errorKey]) setErrors((prev) => ({ ...prev, [errorKey]: "" }));
  };

  const removeFile = (seccion, identifier) => {
    // If it's a string, it's a New File Key (remove from Context)
    if (typeof identifier === "string") {
      updateStepFile("form2B", "paso7", identifier, null);
    }
    // If it's a number, it's an Old File Index (We can't easily delete saved files yet, or you can implement logic here)
    else {
      alert("No se pueden eliminar archivos ya guardados en esta etapa.");
    }
  };

  const agregarItem = (categoriaIndex) => {
    const nuevoPresupuesto = [...localFormData.presupuesto];
    nuevoPresupuesto[categoriaIndex].items.push({
      detalle: "",
      cantidad: "",
      precioUnitario: "",
      valorTotal: "",
      montoAsignado: "",
      montoAprobado: "",
    });

    const newFormData = {
      ...localFormData,
      presupuesto: nuevoPresupuesto,
    };

    setLocalFormData(newFormData);
    updateStepFormData("form2B", "paso7", "presupuesto", nuevoPresupuesto);
  };

  const eliminarItem = (categoriaIndex, itemIndex) => {
    const nuevoPresupuesto = [...localFormData.presupuesto];
    if (nuevoPresupuesto[categoriaIndex].items.length > 1) {
      nuevoPresupuesto[categoriaIndex].items.splice(itemIndex, 1);

      const newFormData = {
        ...localFormData,
        presupuesto: nuevoPresupuesto,
      };

      setLocalFormData(newFormData);
      updateStepFormData("form2B", "paso7", "presupuesto", nuevoPresupuesto);
    }
  };

  const calcularTotalCategoria = (categoriaIndex, campo) => {
    return localFormData.presupuesto[categoriaIndex].items.reduce(
      (total, item) => {
        const valor = parseFloat(item[campo]) || 0;
        return total + valor;
      },
      0
    );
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
  const renderFilesSection = (seccion, errorKey, prefix) => {
    // 1. Get Lists
    const savedFiles = localFormData[seccion].archivos; // URLs from DB
    const newFiles = getNewFilesForSection(prefix);     // Objects from Context
    
    // 2. Calculate Real-Time Counts
    const totalCount = savedFiles.length + newFiles.length;
    const maxFiles = seccion === 'justificacionServicios' ? MAX_FILES_SERVICIOS : MAX_FILES_REMUNERACIONES;
    const isFull = totalCount >= maxFiles;

    return (
      <div className="mt-4">
          {/* DYNAMIC LABEL WITH COUNT */}
          <label className="block mb-2 text-sm font-medium text-gray-900">
              Documentos adjuntos <span className="text-red-500 ml-1">*</span>
              <span className={`ml-2 text-sm ${isFull ? 'text-red-500 font-bold' : 'text-gray-500'}`}>
                 ({totalCount}/{maxFiles} archivos)
              </span>
          </label>
          
          {/* UPLOAD BOX */}
          <div className="flex items-center justify-center w-full mb-3">
              <label className={`flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-lg cursor-pointer hover:bg-gray-100 ${
                   getError(errorKey) ? 'border-red-500 bg-red-50' : 'border-gray-300 bg-gray-50'
              } ${isFull ? 'opacity-50 cursor-not-allowed' : ''}`}>
                  <div className="flex flex-col items-center justify-center pt-5 pb-6">
                      <svg className="w-8 h-8 mb-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"/></svg>
                      <p className="mb-2 text-sm text-gray-500"><span className="font-semibold">Click para subir</span></p>
                  </div>
                  <input type="file" multiple className="hidden" 
                      onChange={(e) => handleFileUpload(seccion, e.target.files)}
                      disabled={isFull}
                      accept=".pdf,.doc,.docx"
                  />
              </label>
          </div>
          {getError(errorKey) && <p className="text-red-500 text-xs mb-2">{getError(errorKey)}</p>}

          <div className="space-y-2">
              {/* A. SAVED FILES (Blue) */}
              {savedFiles.map((url, index) => (
                  <div key={`saved-${index}`} className="flex items-center justify-between bg-blue-50 px-3 py-2 rounded mb-1 border border-blue-100">
                       <div className="flex items-center overflow-hidden">
                          <span className="text-lg mr-2">📎</span>
                          <a href={url} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-700 hover:underline truncate">
                              {typeof url === 'string' ? url.split('/').pop().split('?')[0] : "Archivo Guardado"}
                          </a>
                       </div>
                       <span className="text-xs text-blue-600 font-bold whitespace-nowrap ml-2">Guardado</span>
                  </div>
              ))}

              {/* B. NEW FILES (Green) */}
              {newFiles.map(({key, file}) => (
                  <div key={key} className="flex items-center justify-between bg-green-50 px-3 py-2 rounded mb-1 border border-green-100">
                      <div className="flex items-center overflow-hidden">
                          <svg className="w-5 h-5 text-green-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                          <span className="text-sm text-green-800 truncate">{file.name}</span>
                      </div>
                      <button type="button" onClick={() => removeFile(seccion, key)} className="text-red-500 hover:text-red-700 font-bold ml-2 p-1">
                          ✕
                      </button>
                  </div>
              ))}
          </div>
      </div>
    );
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
                El presupuesto asociado al proyecto debe ser acorde con los
                costos asociados a las actividades propuestas.
              </p>
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <div className="flex items-start">
                  <svg
                    className="w-5 h-5 text-yellow-600 mr-2 mt-0.5 flex-shrink-0"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <div>
                    <p className="text-yellow-800 font-semibold">
                      Recordar: Debe presentar tres (3) cotizaciones.
                    </p>
                    <p className="text-yellow-700 mt-1">
                      ¿Cuál es el monto total del proyecto? ¿En qué se va a
                      gastar el financiamiento solicitado? ¿Cuáles son los
                      gastos de operación del proyecto?
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Budget Table */}
            <div className="space-y-6">
              {localFormData.presupuesto.map((categoria, categoriaIndex) => (
                <div
                  key={categoriaIndex}
                  className="border border-gray-200 rounded-lg overflow-hidden"
                >
                  <div className="bg-gray-100 px-6 py-3 border-b border-gray-200">
                    <h4 className="font-semibold text-gray-900 text-lg">
                      {categoria.categoria}
                    </h4>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left text-gray-500">
                      <thead className="text-xs text-gray-700 uppercase bg-gray-50">
                        <tr>
                          <th
                            scope="col"
                            className="px-6 py-3 font-semibold w-1/5"
                          >
                            DETALLE
                          </th>
                          <th
                            scope="col"
                            className="px-6 py-3 font-semibold w-20"
                          >
                            CANTIDAD
                          </th>
                          <th scope="col" className="px-6 py-3 font-semibold">
                            PRECIO UNITARIO
                          </th>
                          <th scope="col" className="px-6 py-3 font-semibold">
                            VALOR TOTAL
                          </th>
                          <th
                            scope="col"
                            className="px-6 py-3 font-semibold text-xs"
                          >
                            MONTO ASIGNADO COMISIÓN
                          </th>
                          <th
                            scope="col"
                            className="px-6 py-3 font-semibold text-xs"
                          >
                            MONTO APROBADO
                          </th>
                          <th
                            scope="col"
                            className="px-6 py-3 font-semibold w-20"
                          >
                            ACCIONES
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {categoria.items.map((item, itemIndex) => (
                          <tr
                            key={itemIndex}
                            className="bg-white border-b hover:bg-gray-50"
                          >
                            <td className="px-6 py-4">
                              <input
                                type="text"
                                value={item.detalle}
                                onChange={(e) =>
                                  handleItemChange(
                                    categoriaIndex,
                                    itemIndex,
                                    "detalle",
                                    e.target.value
                                  )
                                }
                                className={`w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block p-2.5 ${
                                  getError("detalle", categoriaIndex, itemIndex)
                                    ? "border-red-500"
                                    : ""
                                }`}
                                placeholder="Descripción del producto/servicio"
                                maxLength={200}
                                style={{ color: "#000" }}
                              />
                              {getError(
                                "detalle",
                                categoriaIndex,
                                itemIndex
                              ) && (
                                <p className="text-red-500 text-xs mt-1">
                                  {getError(
                                    "detalle",
                                    categoriaIndex,
                                    itemIndex
                                  )}
                                </p>
                              )}
                            </td>
                            <td className="px-6 py-4">
                              <input
                                type="text"
                                value={item.cantidad}
                                onChange={(e) =>
                                  handleItemChange(
                                    categoriaIndex,
                                    itemIndex,
                                    "cantidad",
                                    e.target.value
                                  )
                                }
                                className={`w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block p-2.5 text-center ${
                                  getError(
                                    "cantidad",
                                    categoriaIndex,
                                    itemIndex
                                  )
                                    ? "border-red-500"
                                    : ""
                                }`}
                                placeholder="0"
                                style={{ color: "#000" }}
                              />
                              {getError(
                                "cantidad",
                                categoriaIndex,
                                itemIndex
                              ) && (
                                <p className="text-red-500 text-xs mt-1">
                                  {getError(
                                    "cantidad",
                                    categoriaIndex,
                                    itemIndex
                                  )}
                                </p>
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
                                  onChange={(e) =>
                                    handleItemChange(
                                      categoriaIndex,
                                      itemIndex,
                                      "precioUnitario",
                                      parseCurrency(e.target.value)
                                    )
                                  }
                                  className={`bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full pl-8 p-2.5 ${
                                    getError(
                                      "precioUnitario",
                                      categoriaIndex,
                                      itemIndex
                                    )
                                      ? "border-red-500"
                                      : ""
                                  }`}
                                  placeholder="0"
                                  style={{ color: "#000" }}
                                />
                              </div>
                              {getError(
                                "precioUnitario",
                                categoriaIndex,
                                itemIndex
                              ) && (
                                <p className="text-red-500 text-xs mt-1">
                                  {getError(
                                    "precioUnitario",
                                    categoriaIndex,
                                    itemIndex
                                  )}
                                </p>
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
                                  onChange={(e) =>
                                    handleItemChange(
                                      categoriaIndex,
                                      itemIndex,
                                      "montoAsignado",
                                      parseCurrency(e.target.value)
                                    )
                                  }
                                  className={`bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full pl-8 p-2.5 ${
                                    getError(
                                      "montoAsignado",
                                      categoriaIndex,
                                      itemIndex
                                    )
                                      ? "border-red-500"
                                      : ""
                                  }`}
                                  placeholder="0"
                                  style={{ color: "#000" }}
                                />
                              </div>
                              {getError(
                                "montoAsignado",
                                categoriaIndex,
                                itemIndex
                              ) && (
                                <p className="text-red-500 text-xs mt-1">
                                  {getError(
                                    "montoAsignado",
                                    categoriaIndex,
                                    itemIndex
                                  )}
                                </p>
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
                                  onChange={(e) =>
                                    handleItemChange(
                                      categoriaIndex,
                                      itemIndex,
                                      "montoAprobado",
                                      parseCurrency(e.target.value)
                                    )
                                  }
                                  className={`bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full pl-8 p-2.5 ${
                                    getError(
                                      "montoAprobado",
                                      categoriaIndex,
                                      itemIndex
                                    )
                                      ? "border-red-500"
                                      : ""
                                  }`}
                                  placeholder="0"
                                  style={{ color: "#000" }}
                                />
                              </div>
                              {getError(
                                "montoAprobado",
                                categoriaIndex,
                                itemIndex
                              ) && (
                                <p className="text-red-500 text-xs mt-1">
                                  {getError(
                                    "montoAprobado",
                                    categoriaIndex,
                                    itemIndex
                                  )}
                                </p>
                              )}
                            </td>
                            <td className="px-6 py-4 text-center">
                              <button
                                type="button"
                                onClick={() =>
                                  eliminarItem(categoriaIndex, itemIndex)
                                }
                                className="text-red-500 hover:text-red-700 p-1 rounded disabled:text-gray-300 disabled:cursor-not-allowed"
                                disabled={categoria.items.length === 1}
                              >
                                <svg
                                  className="w-5 h-5"
                                  fill="currentColor"
                                  viewBox="0 0 20 20"
                                >
                                  <path
                                    fillRule="evenodd"
                                    d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z"
                                    clipRule="evenodd"
                                  />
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
                            $
                            {calcularTotalCategoria(
                              categoriaIndex,
                              "valorTotal"
                            ).toLocaleString()}
                          </td>
                          <td className="px-6 py-4">
                            $
                            {calcularTotalCategoria(
                              categoriaIndex,
                              "montoAsignado"
                            ).toLocaleString()}
                          </td>
                          <td className="px-6 py-4">
                            $
                            {calcularTotalCategoria(
                              categoriaIndex,
                              "montoAprobado"
                            ).toLocaleString()}
                          </td>
                          <td className="px-6 py-4">
                            <button
                              type="button"
                              onClick={() => agregarItem(categoriaIndex)}
                              className="text-primary-600 hover:text-primary-700 p-1 rounded"
                            >
                              <svg
                                className="w-5 h-5"
                                fill="currentColor"
                                viewBox="0 0 20 20"
                              >
                                <path
                                  fillRule="evenodd"
                                  d="M10 5a1 1 0 011 1v3h3a1 1 0 110 2h-3v3a1 1 0 11-2 0v-3H6a1 1 0 110-2h3V6a1 1 0 011-1z"
                                  clipRule="evenodd"
                                />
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
                  <span className="text-lg font-bold text-gray-900">
                    TOTAL GENERAL DEL PROYECTO:
                  </span>
                  <div className="text-right">
                    <div className="text-sm text-gray-600">
                      Valor Total:{" "}
                      <span className="font-bold text-lg text-gray-900">
                        ${calcularTotalGeneral("valorTotal").toLocaleString()}
                      </span>
                    </div>
                    <div className="text-sm text-gray-600">
                      Monto Asignado:{" "}
                      <span className="font-bold text-lg text-gray-900">
                        $
                        {calcularTotalGeneral("montoAsignado").toLocaleString()}
                      </span>
                    </div>
                    <div className="text-sm text-gray-600">
                      Monto Aprobado:{" "}
                      <span className="font-bold text-lg text-gray-900">
                        $
                        {calcularTotalGeneral("montoAprobado").toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Justificación de gastos section */}
        {/* Justificación de gastos section */}
        <div className="border border-gray-300 rounded-lg overflow-hidden">
          <div className="bg-blue-800 text-white px-4 py-2">
            <h3 className="text-lg font-bold">
              Justificación de gastos en prestación de servicios o contratación de personal remunerado
            </h3>
          </div>
          <div className="p-6 space-y-6">
            <p className="text-gray-600 text-sm">
              El monto y detalle deberá insertarse en el Ítem "Otros".
            </p>

            {/* 1. Gasto en prestación de servicios */}
            <div className="border border-gray-200 rounded-lg p-6 bg-gray-50">
              <h4 className="text-lg font-semibold text-gray-900 mb-4">
                1. Gasto en prestación de servicios (a honorarios)
              </h4>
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
                    onChange={(e) => handleJustificacionChange("justificacionServicios", e.target.value)}
                    className={`block p-2.5 w-full text-sm bg-gray-50 rounded-lg border focus:ring-primary-500 focus:border-primary-500 ${
                      getError("justificacionServicios") ? "border-red-500" : "border-gray-300"
                    }`}
                    placeholder="Describa los gastos en prestación de servicios..."
                    maxLength={1000}
                    style={{ color: "#000" }}
                  />
                  {getError("justificacionServicios") && (
                    <p className="text-red-500 text-xs mt-1">{getError("justificacionServicios")}</p>
                  )}
                </div>

                {/* THE FIX: Using the function instead of manual HTML */}
                {renderFilesSection("justificacionServicios", "archivosServicios", "servicios_file")}
              </div>
            </div>

            {/* 2. Gasto en pago de remuneraciones */}
            <div className="border border-gray-200 rounded-lg p-6 bg-gray-50">
              <h4 className="text-lg font-semibold text-gray-900 mb-4">
                2. Gasto en pago de remuneraciones
              </h4>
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
                    onChange={(e) => handleJustificacionChange("justificacionRemuneraciones", e.target.value)}
                    className={`block p-2.5 w-full text-sm bg-gray-50 rounded-lg border focus:ring-primary-500 focus:border-primary-500 ${
                      getError("justificacionRemuneraciones") ? "border-red-500" : "border-gray-300"
                    }`}
                    placeholder="Describa los gastos en pago de remuneraciones..."
                    maxLength={1000}
                    style={{ color: "#000" }}
                  />
                  {getError("justificacionRemuneraciones") && (
                    <p className="text-red-500 text-xs mt-1">{getError("justificacionRemuneraciones")}</p>
                  )}
                </div>

                {/* THE FIX: Using the function instead of manual HTML */}
                {renderFilesSection("justificacionRemuneraciones", "archivosRemuneraciones", "remuneraciones_file")}
              </div>
            </div>
          </div>
        </div>


        <div className="text-center text-gray-600 text-sm">
          <p>
            Use los botones "Siguiente" y "Atrás" en la parte inferior del
            formulario para navegar
          </p>
        </div>
      </div>
    </div>
  );
};

export default Formulario2B7;
