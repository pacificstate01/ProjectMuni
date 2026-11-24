import React, { useState, useEffect, useRef } from "react";
import { Campo } from "../../components/forms";
import { useForm } from "../../context/numero_context";
import { useOutletContext } from "react-router-dom";
import Swal from "sweetalert2";
import { FORMATOS_ARCHIVO, errorFormatoArchivo } from "../../utils/formHelpers";
import { errorCoincidenciaMontos, toNumber } from "../../utils/formValidators";
const Formulario2B7 = () => {
  const { updateStepFormData, updateStepFile, getFormData } = useForm();
  const { concursoId } = useOutletContext();

  // --- 1. GET DATA FROM CONTEXT ---
  const existingData = getFormData("form2B").paso7 || {};

  const form2AData = getFormData("form2A");
  const existingBudget = form2AData?.paso4?.formData?.monto_total;
  const safeParseInt = (val) => {
    if (!val) return 0;
    return parseInt(val.toString().replace(/\./g, ""), 10) || 0;
  };

  const isBudgetReady = Boolean(
    existingBudget && safeParseInt(existingBudget) > 0,
  );
  const existingFormData = existingData.formData || {};
  const [openCategories, setOpenCategories] = useState({});


  // Helper to find NEW files in context (Green)

  const MAX_FILES_SERVICIOS = 10;
  const MAX_FILES_REMUNERACIONES = 10;
  const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

  // --- 2. INITIALIZE STATE ---
  const [localFormData, setLocalFormData] = useState({
    concurso_id: concursoId,
    justificacion: existingData?.formData?.justificacion ?? false,
    presupuesto: [
      {
        categoria: "Materiales Aseo y Oficina.",
        items: [
          { detalle: "", cantidad: "", precioUnitario: "", valorTotal: "" },
        ],
      },
      {
        categoria: "Insumos médicos y Afines.",
        items: [
          { detalle: "", cantidad: "", precioUnitario: "", valorTotal: "" },
        ],
      },
      {
        categoria: "Alimentación para Actividad.",
        items: [
          { detalle: "", cantidad: "", precioUnitario: "", valorTotal: "" },
        ],
      },
      {
        categoria: "Pasajes y Movilización.",
        items: [
          { detalle: "", cantidad: "", precioUnitario: "", valorTotal: "" },
        ],
      },
      {
        categoria:
          "Reparaciones y mejoras menores de la sede de funcionamiento.",
        items: [
          { detalle: "", cantidad: "", precioUnitario: "", valorTotal: "" },
        ],
      },
      {
        categoria: "Otros (especificar).",
        items: [
          { detalle: "", cantidad: "", precioUnitario: "", valorTotal: "" },
        ],
      },
    ],
    justificacionServicios: { descripcion: "", archivos: [] },
    justificacionRemuneraciones: { descripcion: "", archivos: [] },
    ...existingFormData, // Load text fields (presupuesto, descripciones)
  });
  const [errors, setErrors] = useState({});

  // Same rule as the final submit and the backend: the F-2.A amount must exist
  // and the budget total must match it exactly.
  const budgetError = errorCoincidenciaMontos(
    form2AData?.paso4?.formData,
    localFormData,
  );

  // Per-category cotizaciones state
  const MAX_COTIZACIONES_PER_CAT = 5;
  const [cotizaciones, setCotizaciones] = useState(() => {
    // Load from context if available
    const saved = existingFormData?.cotizaciones || {};
    return saved;
  });


  //Si/no conditional 
  const [incluyeServicios, setIncluyeServicios] = useState(
  localFormData?.incluyeServiciosHonorarios ?? null
);
const hasJustificacionData = () => {
  const justificacion = localFormData.justificacionServicios;
  const hasDescription = justificacion?.descripcion?.trim() !== "";
  const hasFiles = justificacion?.archivos?.length > 0;
  return hasDescription || hasFiles;
};
const handleServiciosChange = (value) => {
  // If clicking "No" AND there is data
  if (value === false && hasJustificacionData()) {
    Swal.fire({
      title: '¿Eliminar justificación?',
      text: 'Se perderá toda la justificación y los documentos cargados.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    }).then((result) => {
      if (result.isConfirmed) {
        // User confirmed - clear everything
        setIncluyeServicios(false);
        
        // Clear descriptions and archivos arrays
        updateStepFormData("form2B", "paso7", "justificacionServicios", {
          descripcion: "",
          archivos: []
        });
        updateStepFormData("form2B", "paso7", "justificacionRemuneraciones", {
          descripcion: "",
          archivos: []
        });
        
        // Clear all file URL keys from formData (servicios_file_0, remuneraciones_file_0, etc.)
        const currentFormData = getFormData("form2B").paso7?.formData || {};
        Object.keys(currentFormData).forEach(key => {
          if (key.startsWith("servicios_file") || key.startsWith("remuneraciones_file")) {
            updateStepFormData("form2B", "paso7", key, null);
          }
        });
        
        // Clear all file objects from the files bucket
        const currentFiles = getFormData("form2B").paso7?.files || {};
        Object.keys(currentFiles).forEach(key => {
          if (key.startsWith("servicios_file") || key.startsWith("remuneraciones_file")) {
            updateStepFile("form2B", "paso7", key, null);
          }
        });
        
        // Clear local state
        setLocalFormData(prev => ({
          ...prev,
          justificacionServicios: { descripcion: "", archivos: [] },
          justificacionRemuneraciones: { descripcion: "", archivos: [] }
        }));
        
        updateStepFormData("form2B", "paso7", "incluyeServiciosHonorarios", false);
      } else {
        // User cancelled - keep "Sí" selected
        setIncluyeServicios(true);
      }
    });
  } else {
    // No data to delete, just change the value
    setIncluyeServicios(value);
    updateStepFormData("form2B", "paso7", "incluyeServiciosHonorarios", value);
  }
};

  // --- 3. THE BRIDGE: LOAD SAVED FILES FROM DB TO ARRAYS ---
  // This effect runs ONCE on load to gather backend-saved URLs into the archivos array.
  // We use a ref to prevent it from re-running and overwriting locally-added files.
  const initialFileLoadDone = useRef(false);
  useEffect(() => {
    if (initialFileLoadDone.current) return; // Don't overwrite after initial load
    if (Object.keys(existingFormData).length > 0) {
      initialFileLoadDone.current = true;
      const serviciosUrls = [];
      const remuneracionesUrls = [];

      Object.keys(existingFormData).forEach((key) => {
        const value = existingFormData[key];
        // Check if it's a file URL string saved by the backend
        if (
          typeof value === "string" &&
          (value.startsWith("/media/") || value.startsWith("http"))
        ) {
          if (key.startsWith("servicios_file")) {
            serviciosUrls.push(value);
          } else if (key.startsWith("remuneraciones_file")) {
            remuneracionesUrls.push(value);
          }
        }
      });

      // Only update if we actually found saved URLs
      if (serviciosUrls.length > 0 || remuneracionesUrls.length > 0) {
        setLocalFormData((prev) => ({
          ...prev,
          justificacionServicios: {
            ...prev.justificacionServicios,
            archivos: serviciosUrls.length > 0 ? serviciosUrls : prev.justificacionServicios.archivos,
          },
          justificacionRemuneraciones: {
            ...prev.justificacionRemuneraciones,
            archivos: remuneracionesUrls.length > 0 ? remuneracionesUrls : prev.justificacionRemuneraciones.archivos,
          },
        }));
      }
    }
  }, [existingFormData]);

  // --- 4. CONCURSO ID SYNC ---
  useEffect(() => {
    if (concursoId) {
      setLocalFormData((prev) => ({ ...prev, concurso_id: concursoId }));
      updateStepFormData("form2B", "paso7", "concurso_id", concursoId);
    }
  }, [concursoId]);

  // --- 5. HELPERS (VALIDATION & FORMATTING) ---
  const validateText = (value) =>
    value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ0-9\s.,;:()\-_]/g, "");

  const validateInteger = (value) => value.replace(/[^0-9]/g, "");

  const calculateValorTotal = (cantidad, precioUnitario) => {
    const cant = toNumber(cantidad);
    const precio = toNumber(precioUnitario);
    return (cant * precio).toString();
  };
  // --- 6. FORM VALIDATION ---
  const validateForm = () => {
    const newErrors = {};
    if (!concursoId) newErrors.concurso_id = "ID del concurso no encontrado";

    // Validate Budget items
    let hasAtLeastOneItem = false;
    localFormData.presupuesto.forEach((categoria, categoriaIndex) => {
      categoria.items.forEach((item, itemIndex) => {
        const hasDetalle = item.detalle.trim() !== "";
        const hasCantidad = item.cantidad.trim() !== "";
        const hasPrecio = item.precioUnitario.trim() !== "";
        
        // Skip validation if the row is completely empty
        const isEmptyRow = !hasDetalle && !hasCantidad && !hasPrecio;
        
        if (!isEmptyRow) {
          hasAtLeastOneItem = true;
          if (!hasDetalle)
            newErrors[`detalle_${categoriaIndex}_${itemIndex}`] =
              "El detalle es obligatorio para un ítem ingresado";
          if (!hasCantidad)
            newErrors[`cantidad_${categoriaIndex}_${itemIndex}`] =
              "La cantidad es obligatoria";
          if (!hasPrecio)
            newErrors[`precioUnitario_${categoriaIndex}_${itemIndex}`] =
              "El precio unitario es obligatorio";
        }
      });
    });
    
    if (!hasAtLeastOneItem) {
      newErrors.presupuesto = "Debe ingresar al menos un ítem en el presupuesto";
    }

    // Cotizaciones validation: non-empty categories need >= 1 cotizacion
    localFormData.presupuesto.forEach((categoria, catIdx) => {
      const hasItems = categoria.items.some(item =>
        item.detalle.trim() || item.cantidad.trim() || item.precioUnitario.trim()
      );
      if (hasItems) {
        const catFiles = cotizaciones[catIdx] || [];
        if (catFiles.length < 1) {
          newErrors[`cotizaciones_${catIdx}`] = `Debe adjuntar al menos 1 cotización para "${categoria.categoria}"`;
        }
      }
    });

    // Bug 1.5 fix: Budget mismatch must block submission
    if (budgetError) {
      newErrors.budgetMismatch = budgetError;
    }

    // Bug 1.4 fix: Validate the Sí/No toggle is answered
    if (incluyeServicios === null) {
      newErrors.incluyeServicios = "Debe indicar si el proyecto contempla gasto en prestación de servicios";
    }

    // Bug 1.3 fix: Only validate descriptions & files when toggle is "Sí"
    if (incluyeServicios === true) {
      // Validate Descriptions
      if (!localFormData.justificacionServicios.descripcion.trim()) {
        newErrors.justificacionServicios =
          "La descripción de servicios es obligatoria";
      }
      if (!localFormData.justificacionRemuneraciones.descripcion.trim()) {
        newErrors.justificacionRemuneraciones =
          "La descripción de remuneraciones es obligatoria";
      }

      // Bug 1.2 fix: Validate files — at least 1, up to MAX
      const totalServicios = localFormData.justificacionServicios?.archivos?.length || 0;
      const totalRemuneraciones = localFormData.justificacionRemuneraciones?.archivos?.length || 0;

      if (totalServicios === 0) {
        newErrors.archivosServicios = "Debe adjuntar al menos 1 archivo de respaldo para servicios";
      } else if (totalServicios > MAX_FILES_SERVICIOS) {
        newErrors.archivosServicios = `Máximo ${MAX_FILES_SERVICIOS} archivos. Actualmente: ${totalServicios}`;
      }
      if (totalRemuneraciones === 0) {
        newErrors.archivosRemuneraciones = "Debe adjuntar al menos 1 archivo de respaldo para remuneraciones";
      } else if (totalRemuneraciones > MAX_FILES_REMUNERACIONES) {
        newErrors.archivosRemuneraciones = `Máximo ${MAX_FILES_REMUNERACIONES} archivos. Actualmente: ${totalRemuneraciones}`;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // --- 7. EVENT LISTENERS ---
  useEffect(() => {
    const handleValidateStep = (event) => {
      if (event.detail.step === "paso7") {
        const isValid = validateForm();
        window.dispatchEvent(
          new CustomEvent("stepValidation", {
            detail: { step: "paso7", isValid: isValid, errors: errors },
          }),
        );
      }
    };
    window.addEventListener("validateStep", handleValidateStep);
    return () => window.removeEventListener("validateStep", handleValidateStep);
  }, [localFormData, errors, incluyeServicios, cotizaciones, budgetError]);

  // --- 8. HANDLERS (BUDGET & TEXT) ---
  const handleItemChange = (categoriaIndex, itemIndex, field, value) => {
    const nuevoPresupuesto = [...localFormData.presupuesto];
    let cleanedValue = value;

    if (field === "detalle") cleanedValue = validateText(value);
    // Cantidad and precio are whole numbers; prices are CLP (no decimals,
    // "." is only the thousands separator shown in the input).
    else cleanedValue = validateInteger(value);

    nuevoPresupuesto[categoriaIndex].items[itemIndex][field] = cleanedValue;

    // Auto-Calculate Total
    if (field === "cantidad" || field === "precioUnitario") {
      const cant = nuevoPresupuesto[categoriaIndex].items[itemIndex].cantidad;
      const precio =
        nuevoPresupuesto[categoriaIndex].items[itemIndex].precioUnitario;
      nuevoPresupuesto[categoriaIndex].items[itemIndex].valorTotal =
        calculateValorTotal(cant, precio);
    }

    const newFormData = { ...localFormData, presupuesto: nuevoPresupuesto };
    setLocalFormData(newFormData);
    updateStepFormData("form2B", "paso7", "presupuesto", nuevoPresupuesto);

    // Clear error
    const errorKey = `${field}_${categoriaIndex}_${itemIndex}`;
    if (errors[errorKey]) setErrors((prev) => ({ ...prev, [errorKey]: "" }));
  };
  const toggleCategory = (categoriaIndex) => {
    setOpenCategories((prev) => ({
      ...prev,
      [categoriaIndex]: !prev[categoriaIndex],
    }));
  };
  const handleJustificacionChange = (seccion, value) => {
    const newJustificacion = {
      ...localFormData[seccion],
      descripcion: validateText(value),
    };
    const newFormData = { ...localFormData, [seccion]: newJustificacion };

    setLocalFormData(newFormData);
    updateStepFormData("form2B", "paso7", seccion, newJustificacion);
    if (errors[seccion]) setErrors((prev) => ({ ...prev, [seccion]: "" }));
  };
  const formatCurrency = (value) => {
    if (value === "" || value === null || value === undefined) return "";
    return toNumber(value).toLocaleString("es-CL");
  };
  const calcularTotalCategoria = (idx, f) =>
    localFormData.presupuesto[idx].items.reduce(
      (acc, i) => acc + toNumber(i[f]),
      0,
    );
  const parseCurrency = (v) => v.replace(/\./g, "");
  const calcularTotalGeneral = (f) =>
    localFormData.presupuesto.reduce(
      (acc, c) =>
        acc + c.items.reduce((iAcc, i) => iAcc + toNumber(i[f]), 0),
      0,
    );
  const totalGeneral = calcularTotalGeneral("valorTotal");
  const agregarItem = (categoriaIndex) => {
    const nuevoPresupuesto = [...localFormData.presupuesto];
    nuevoPresupuesto[categoriaIndex].items.push({
      detalle: "",
      cantidad: "",
      precioUnitario: "",
      valorTotal: "",
      isAdded: true,
    });
    setLocalFormData({ ...localFormData, presupuesto: nuevoPresupuesto });
    updateStepFormData("form2B", "paso7", "presupuesto", nuevoPresupuesto);
  };

  // --- COTIZACIONES FILE HANDLERS ---
  const handleCotizacionUpload = (categoriaIndex, files) => {
    const currentFiles = cotizaciones[categoriaIndex] || [];
    const newFiles = Array.from(files);
    const totalFiles = currentFiles.length + newFiles.length;

    if (totalFiles > MAX_COTIZACIONES_PER_CAT) {
      alert(`Máximo ${MAX_COTIZACIONES_PER_CAT} cotizaciones por categoría. Actualmente: ${currentFiles.length}`);
      return;
    }

    for (const file of newFiles) {
      const formatError = errorFormatoArchivo(file);
      if (formatError) {
        alert(formatError);
        return;
      }
      if (file.size > MAX_FILE_SIZE) {
        alert(`El archivo ${file.name} excede 10MB`);
        return;
      }
    }

    const updatedFiles = [...currentFiles, ...newFiles];
    const updatedCotizaciones = { ...cotizaciones, [categoriaIndex]: updatedFiles };
    setCotizaciones(updatedCotizaciones);

    // Sync to context
    updateStepFormData("form2B", "paso7", "cotizaciones", 
      Object.fromEntries(Object.entries(updatedCotizaciones).map(([k, v]) => [k, v.map(f => f instanceof File ? f.name : f)]))
    );
    newFiles.forEach((file, i) => {
      updateStepFile("form2B", "paso7", `cotizacion_cat${categoriaIndex}_file${currentFiles.length + i}`, file);
    });

    // Clear error
    if (errors[`cotizaciones_${categoriaIndex}`]) {
      setErrors(prev => ({ ...prev, [`cotizaciones_${categoriaIndex}`]: "" }));
    }
  };

  const removeCotizacion = (categoriaIndex, fileIndex) => {
    const currentFiles = cotizaciones[categoriaIndex] || [];
    const removed = currentFiles[fileIndex];
    if (removed instanceof File) {
      updateStepFile("form2B", "paso7", `cotizacion_cat${categoriaIndex}_file${fileIndex}`, null);
    }

    const updatedFiles = currentFiles.filter((_, i) => i !== fileIndex);
    const updatedCotizaciones = { ...cotizaciones, [categoriaIndex]: updatedFiles };
    setCotizaciones(updatedCotizaciones);

    // Re-index
    updatedFiles.forEach((file, i) => {
      if (file instanceof File) {
        updateStepFile("form2B", "paso7", `cotizacion_cat${categoriaIndex}_file${i}`, file);
      }
    });
    for (let i = updatedFiles.length; i < currentFiles.length; i++) {
      updateStepFile("form2B", "paso7", `cotizacion_cat${categoriaIndex}_file${i}`, null);
    }

    updateStepFormData("form2B", "paso7", "cotizaciones",
      Object.fromEntries(Object.entries(updatedCotizaciones).map(([k, v]) => [k, v.map(f => f instanceof File ? f.name : f)]))
    );
  };

  const eliminarItem = (categoriaIndex, itemIndex) => {
    const nuevoPresupuesto = [...localFormData.presupuesto];
    if (nuevoPresupuesto[categoriaIndex].items.length > 1) {
      nuevoPresupuesto[categoriaIndex].items.splice(itemIndex, 1);
      setLocalFormData({ ...localFormData, presupuesto: nuevoPresupuesto });
      updateStepFormData("form2B", "paso7", "presupuesto", nuevoPresupuesto);
    }
  };

  // --- 9. FILE HANDLERS (YOUR LOGIC) ---
  // Bug 1.1 fix: Use updateStepFile for binary files so they survive JSON.stringify
  const handleFileUpload = (seccion, files) => {
  const currentArchivos = localFormData[seccion]?.archivos || [];
  const newFiles = Array.from(files);
  const totalFiles = currentArchivos.length + newFiles.length;
  const maxFiles = seccion === "justificacionServicios" ? MAX_FILES_SERVICIOS : MAX_FILES_REMUNERACIONES;
  const prefix = seccion === "justificacionServicios" ? "servicios_file" : "remuneraciones_file";
  
  // Check max limit
  if (totalFiles > maxFiles) {
    alert(`Máximo ${maxFiles} archivos. Actualmente tiene: ${currentArchivos.length}`);
    return;
  }
  
  // Check file sizes
  for (const file of newFiles) {
    const formatError = errorFormatoArchivo(file);
    if (formatError) {
      alert(formatError);
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      alert(`El archivo ${file.name} excede 10MB`);
      return;
    }
  }
  
  // Add files to the local archivos array (for UI display)
  const updatedArchivos = [...currentArchivos, ...newFiles];
  const updatedSection = {
    ...localFormData[seccion],
    descripcion: localFormData[seccion]?.descripcion || "",
    archivos: updatedArchivos
  };
  
  // Update local state
  setLocalFormData(prev => ({ ...prev, [seccion]: updatedSection }));
  
  // Save description to formData (JSON-safe, no File objects)
  updateStepFormData("form2B", "paso7", seccion, {
    descripcion: updatedSection.descripcion,
    archivos: updatedArchivos.map(f => (f instanceof File ? f.name : f))
  });
  
  // Sync each NEW File object to the files bucket via updateStepFile
  newFiles.forEach((file, i) => {
    const fileKey = `${prefix}_${currentArchivos.length + i}`;
    updateStepFile("form2B", "paso7", fileKey, file);
  });
  
  // Clear error if exists
  const errorKey = seccion === "justificacionServicios" ? "archivosServicios" : "archivosRemuneraciones";
  if (errors[errorKey]) {
    setErrors(prev => ({ ...prev, [errorKey]: "" }));
  }
};

  const removeFile = (seccion, indexToRemove) => {
  const currentArchivos = localFormData[seccion]?.archivos || [];
  const prefix = seccion === "justificacionServicios" ? "servicios_file" : "remuneraciones_file";
  
  // Remove the file from the context's files bucket
  const removedItem = currentArchivos[indexToRemove];
  if (removedItem instanceof File) {
    updateStepFile("form2B", "paso7", `${prefix}_${indexToRemove}`, null);
  }
  
  const updatedArchivos = currentArchivos.filter((_, index) => index !== indexToRemove);
  
  const updatedSection = {
    ...localFormData[seccion],
    archivos: updatedArchivos
  };
  
  setLocalFormData(prev => ({ ...prev, [seccion]: updatedSection }));
  
  // Re-sync file keys so they are sequential
  updateStepFormData("form2B", "paso7", seccion, {
    descripcion: updatedSection.descripcion,
    archivos: updatedArchivos.map(f => (f instanceof File ? f.name : f))
  });
  
  // Re-index all remaining File objects in the files bucket
  updatedArchivos.forEach((file, i) => {
    if (file instanceof File) {
      updateStepFile("form2B", "paso7", `${prefix}_${i}`, file);
    }
  });
  // Clear any orphaned keys beyond the new length
  for (let i = updatedArchivos.length; i < currentArchivos.length; i++) {
    updateStepFile("form2B", "paso7", `${prefix}_${i}`, null);
  }
};

  // --- 10. RENDER FILES SECTION ---
  const renderFilesSection = (seccion, errorKey, title) => {
  const archivos = localFormData[seccion]?.archivos || [];
  const maxFiles = seccion === "justificacionServicios" ? MAX_FILES_SERVICIOS : MAX_FILES_REMUNERACIONES;
  const isFull = archivos.length >= maxFiles;
  
  return (
    <div className="mt-4">
      <label className="block text-sm font-medium text-gray-700 mb-2">
        {title} (Máximo {maxFiles} archivos)
      </label>
      
      {/* File input */}
      <input
        type="file"
        multiple
        accept={FORMATOS_ARCHIVO}
        onChange={(e) => {
          if (e.target.files.length > 0) {
            handleFileUpload(seccion, e.target.files);
            e.target.value = ''; // Reset input
          }
        }}
        disabled={isFull}
        className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
      />
      
      {/* File list */}
      {archivos.length > 0 && (
        <div className="mt-2 space-y-1">
          {archivos.map((file, idx) => (
            <div key={idx} className="flex justify-between items-center bg-gray-50 p-2 rounded">
              <span className="text-sm text-gray-600 truncate">
                {file.name || file}
              </span>
              <button
                type="button"
                onClick={() => removeFile(seccion, idx)}
                className="text-red-500 hover:text-red-700 text-sm"
              >
                Eliminar
              </button>
            </div>
          ))}
        </div>
      )}
      
      <p className="text-xs text-gray-500 mt-1">
        {archivos.length} de {maxFiles} archivos
      </p>
      
      {errors[errorKey] && (
        <p className="text-red-500 text-xs mt-1">{errors[errorKey]}</p>
      )}
    </div>
  );
};

  // Bug 5.3 fix: getError now supports indexed keys for budget table
  const getError = (field, catIdx, itemIdx) => {
    if (catIdx !== undefined && itemIdx !== undefined) {
      return errors[`${field}_${catIdx}_${itemIdx}`];
    }
    return errors[field];
  };
  return (
    <div className="p-6">
      {!isBudgetReady ? (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-center">
          <p className="text-yellow-800">
            ⚠️ Porfavor completar paso 4 del formulario 2A para avanzar
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
            <p className="text-green-800">
              Paso 4 del formulario 2A completado correctamente!
            </p>
          </div>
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
                      <p className="text-blue-800 text-sm">
                        <strong>Recordar:</strong> Se sugiere presentar al menos dos (2) cotizaciones por cada ítem. Es obligatorio presentar al menos una (1).
                      </p>
                      <p className="text-yellow-700 mt-1">
                        ¿Cuál es el monto total del proyecto? ¿En qué se va a
                        gastar el financiamiento solicitado? ¿Cuáles son los
                        gastos de operación del proyecto?
                      </p>
                    </div>
                  </div>
                </div>
                <div className="bg-primary-50 border border-primary-200 rounded-lg p-4 mt-4">
                  <div className="flex justify-between items-center">
                    <span className="text-lg font-bold text-gray-900">
                      MONTO TOTAL SOLICITADO:
                    </span>
                    <div className="text-right">
                      <div className="text-sm text-gray-600">
                        Monto Total:{" "}
                        <span className="font-bold text-lg text-gray-900">
                          ${existingBudget}
                        </span>
                      </div>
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
                    <div
                      className="bg-gray-100 px-6 py-3 border-b border-gray-200 flex justify-between items-center cursor-pointer"
                      onClick={() => toggleCategory(categoriaIndex)}
                    >
                      <h4 className="font-semibold text-gray-900 text-lg">
                        {categoria.categoria}
                      </h4>

                      {/* Dropdown Arrow */}
                      <button
                        type="button"
                        className="text-gray-500 hover:text-gray-700 transition-transform focus:outline-none"
                        style={{
                          transform: openCategories[categoriaIndex]
                            ? "rotate(180deg)"
                            : "rotate(0deg)",
                        }}
                      >
                        <svg
                          className="w-5 h-5"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M19 9l-7 7-7-7"
                          />
                        </svg>
                      </button>
                    </div>
                    <Campo name="presupuesto"
                      className={`category-content ${openCategories[categoriaIndex] === true ? "open" : ""}`}
                    >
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
                              <th
                                scope="col"
                                className="px-6 py-3 font-semibold"
                              >
                                PRECIO UNITARIO
                              </th>
                              <th
                                scope="col"
                                className="px-6 py-3 font-semibold"
                              >
                                VALOR TOTAL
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
                                        e.target.value,
                                      )
                                    }
                                    className={`w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block p-2.5 ${
                                      getError(
                                        "detalle",
                                        categoriaIndex,
                                        itemIndex,
                                      )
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
                                    itemIndex,
                                  ) && (
                                    <p className="text-red-500 text-xs mt-1">
                                      {getError(
                                        "detalle",
                                        categoriaIndex,
                                        itemIndex,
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
                                        e.target.value,
                                      )
                                    }
                                    className={`w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block p-2.5 text-center ${
                                      getError(
                                        "cantidad",
                                        categoriaIndex,
                                        itemIndex,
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
                                    itemIndex,
                                  ) && (
                                    <p className="text-red-500 text-xs mt-1">
                                      {getError(
                                        "cantidad",
                                        categoriaIndex,
                                        itemIndex,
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
                                      value={formatCurrency(
                                        item.precioUnitario,
                                      )}
                                      onChange={(e) =>
                                        handleItemChange(
                                          categoriaIndex,
                                          itemIndex,
                                          "precioUnitario",
                                          parseCurrency(e.target.value),
                                        )
                                      }
                                      className={`bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full pl-8 p-2.5 ${
                                        getError(
                                          "precioUnitario",
                                          categoriaIndex,
                                          itemIndex,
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
                                    itemIndex,
                                  ) && (
                                    <p className="text-red-500 text-xs mt-1">
                                      {getError(
                                        "precioUnitario",
                                        categoriaIndex,
                                        itemIndex,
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
                                <td className="px-6 py-4 text-center">
                                  {item.isAdded && (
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
                                  )}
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
                                {formatCurrency(calcularTotalCategoria(
                                  categoriaIndex,
                                  "valorTotal",
                                ))}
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

                      {/* Per-category cotizaciones upload */}
                      {(() => {
                        const hasItems = categoria.items.some(item =>
                          item.detalle.trim() || item.cantidad.trim() || item.precioUnitario.trim()
                        );
                        if (!hasItems) return null;
                        const catFiles = cotizaciones[categoriaIndex] || [];
                        const isFull = catFiles.length >= MAX_COTIZACIONES_PER_CAT;
                        return (
                          <div className="px-6 py-4 bg-gray-50 border-t border-gray-200">
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              📎 Cotizaciones para {categoria.categoria} (mín. 1, se sugieren 2, máx. {MAX_COTIZACIONES_PER_CAT})
                            </label>
                            <input
                              type="file"
                              multiple
                              accept={FORMATOS_ARCHIVO}
                              onChange={(e) => {
                                if (e.target.files.length > 0) {
                                  handleCotizacionUpload(categoriaIndex, e.target.files);
                                  e.target.value = '';
                                }
                              }}
                              disabled={isFull}
                              className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                            />
                            {catFiles.length > 0 && (
                              <div className="mt-2 space-y-1">
                                {catFiles.map((file, idx) => (
                                  <div key={idx} className="flex justify-between items-center bg-white p-2 rounded border border-gray-200">
                                    <span className="text-sm text-gray-600 truncate">{file.name || file}</span>
                                    <button
                                      type="button"
                                      onClick={() => removeCotizacion(categoriaIndex, idx)}
                                      className="text-red-500 hover:text-red-700 text-sm ml-2"
                                    >
                                      Eliminar
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                            <p className="text-xs text-gray-500 mt-1">
                              {catFiles.length} de {MAX_COTIZACIONES_PER_CAT} archivos
                            </p>
                            {catFiles.length === 1 && (
                              <div className="bg-yellow-50 border border-yellow-200 rounded p-2 mt-2">
                                <p className="text-yellow-800 text-xs font-semibold flex items-center">
                                  <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                                  </svg>
                                  Se sugiere adjuntar al menos 2 cotizaciones.
                                </p>
                              </div>
                            )}
                            {errors[`cotizaciones_${categoriaIndex}`] && (
                              <p className="text-red-500 text-xs mt-1">{errors[`cotizaciones_${categoriaIndex}`]}</p>
                            )}
                          </div>
                        );
                      })()}
                    </Campo>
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
                          ${formatCurrency(totalGeneral)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
                {budgetError && (
                  <p className="text-red-500 text-xs mt-1">{budgetError}</p>
                )}
              </div>
            </div>
          </div>
          <div className="border border-gray-300 rounded-lg overflow-hidden mb-6">
  <div className="bg-blue-800 text-white px-4 py-2 text-center">
    <h3 className="text-lg font-bold mb-5">
      ¿El proyecto contempla gasto en prestación de servicios (a honorarios)?
    </h3>
    <Campo name="incluyeServiciosHonorarios" className="space-x-4">
      {/* SI Button */}
      <button
        onClick={() => handleServiciosChange(true)}
        className={`px-4 py-2 rounded-md transition-colors text-lg font-bold ${
          incluyeServicios === true
            ? "bg-gray-400 text-gray-700 cursor-not-allowed opacity-50"
            : "bg-green-500 text-white hover:bg-green-600"
        }`}
        disabled={incluyeServicios === true}
      >
        Sí
      </button>

      {/* NO Button */}
      <button
        onClick={() => handleServiciosChange(false)}
        className={`px-4 py-2 rounded-md transition-colors text-lg font-bold ${
          incluyeServicios === false
            ? "bg-gray-400 text-gray-700 cursor-not-allowed opacity-50"
            : "bg-red-500 text-white hover:bg-red-600"
        }`}
        disabled={incluyeServicios === false}
      >
        No
      </button>
    </Campo>
    {/* Bug 1.4: Show error if toggle is unanswered */}
    {getError("incluyeServicios") && (
      <p className="text-yellow-300 text-sm mt-2">{getError("incluyeServicios")}</p>
    )}
  </div>
</div>
          {/* Justificación de gastos section */}
          {incluyeServicios === true && (
            <div className="border border-gray-300 rounded-lg overflow-hidden">
              <div className="bg-blue-800 text-white px-4 py-2">
                <h3 className="text-lg font-bold">
                  Justificación de gastos en prestación de servicios o
                  contratación de personal remunerado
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
                      <p className="text-yellow-800 text-sm">
                        <strong>Recordar:</strong> Deberá adjuntar
                        adicionalmente currículum vitae debidamente firmado y
                        certificado de título, que deberá estar debidamente
                        registrado y reconocido, si este ha sido obtenido en el
                        extranjero.
                      </p>
                    </div>
                  </div>

                  <Campo name="justificacionServicios" className="space-y-4">
                    <div>
                      <label className="block mb-2 text-sm font-medium text-gray-900">
                        Descripción de los gastos en prestación de servicios:
                        <span className="text-red-500 ml-1">*</span>
                      </label>
                      <textarea
                        rows={4}
                        value={localFormData.justificacionServicios.descripcion}
                        onChange={(e) =>
                          handleJustificacionChange(
                            "justificacionServicios",
                            e.target.value,
                          )
                        }
                        className={`block p-2.5 w-full text-sm bg-gray-50 rounded-lg border focus:ring-primary-500 focus:border-primary-500 ${
                          getError("justificacionServicios")
                            ? "border-red-500"
                            : "border-gray-300"
                        }`}
                        placeholder="Describa los gastos en prestación de servicios..."
                        maxLength={1000}
                        style={{ color: "#000" }}
                      />
                      {getError("justificacionServicios") && (
                        <p className="text-red-500 text-xs mt-1">
                          {getError("justificacionServicios")}
                        </p>
                      )}
                    </div>

                    {/* THE FIX: Using the function instead of manual HTML */}
                    {renderFilesSection("justificacionServicios", "archivosServicios", "Documentos de respaldo para gastos en prestación de servicios")}
                  </Campo>
                </div>

                {/* 2. Gasto en pago de remuneraciones */}
                <div className="border border-gray-200 rounded-lg p-6 bg-gray-50">
                  <h4 className="text-lg font-semibold text-gray-900 mb-4">
                    2. Gasto en pago de remuneraciones
                  </h4>
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-4">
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
                      <p className="text-yellow-800 text-sm">
                        <strong>Recordar:</strong> Deberá adjuntar
                        adicionalmente contrato de trabajo, liquidaciones de
                        sueldo y documentos que respalden el pago de las leyes
                        sociales.
                      </p>
                    </div>
                  </div>

                  <Campo name="justificacionRemuneraciones" className="space-y-4">
                    <div>
                      <label className="block mb-2 text-sm font-medium text-gray-900">
                        Descripción de los gastos en pago de remuneraciones:
                        <span className="text-red-500 ml-1">*</span>
                      </label>
                      <textarea
                        rows={4}
                        value={
                          localFormData.justificacionRemuneraciones.descripcion
                        }
                        onChange={(e) =>
                          handleJustificacionChange(
                            "justificacionRemuneraciones",
                            e.target.value,
                          )
                        }
                        className={`block p-2.5 w-full text-sm bg-gray-50 rounded-lg border focus:ring-primary-500 focus:border-primary-500 ${
                          getError("justificacionRemuneraciones")
                            ? "border-red-500"
                            : "border-gray-300"
                        }`}
                        placeholder="Describa los gastos en pago de remuneraciones..."
                        maxLength={1000}
                        style={{ color: "#000" }}
                      />
                      {getError("justificacionRemuneraciones") && (
                        <p className="text-red-500 text-xs mt-1">
                          {getError("justificacionRemuneraciones")}
                        </p>
                      )}
                    </div>

                    {/* THE FIX: Using the function instead of manual HTML */}
                    {renderFilesSection("justificacionRemuneraciones", "archivosRemuneraciones", "Documentos de respaldo para contratación de personal remunerado")}
                  </Campo>
                </div>
              </div>
            </div>
          )}
          <div className="text-center text-gray-600 text-sm">
            <p>
              Use los botones "Siguiente" y "Atrás" en la parte inferior del
              formulario para navegar
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
export default Formulario2B7;
