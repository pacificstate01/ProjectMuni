import { isValidEmail, isValidRut, isValidPhone } from "./formHelpers";

// --- Validaciones Formulario 2A ---

export const validateForm2A = (allData) => {
  let errors = {};
  
  // Paso 1
  const paso1 = allData.paso1?.formData || {};
  const reqPaso1 = [
    'institucion', 'numero_decreto', 'entidad_decreto', 'fecha_decreto', 'rut',
    'domicilio', 'telefono', 'correo', 'correo_confirmacion', 'banco', 'tipo_cuenta',
    'numero_cuenta', 'objetivos', 'certificado_numero', 'certificado_fecha',
    'certificado_institucion'
  ];
  
  reqPaso1.forEach(field => {
    if (!paso1[field]?.toString().trim()) {
      errors[`paso1`] = `El Paso 1 está incompleto (falta ${field})`;
    }
  });

  if (paso1.entidad_decreto === 'Otro' && !paso1.entidad_decreto_otro?.trim()) {
    errors.paso1 = "El Paso 1 está incompleto (Indique la entidad de decreto)";
  }
  if (paso1.correo && !isValidEmail(paso1.correo)) {
    errors.paso1 = "El Paso 1 tiene un correo inválido";
  }
  if (paso1.correo && paso1.correo_confirmacion && paso1.correo !== paso1.correo_confirmacion) {
    errors.paso1 = "El Paso 1 tiene correos que no coinciden";
  }
  if (paso1.rut && !isValidRut(paso1.rut)) {
    errors.paso1 = "El Paso 1 tiene un formato de RUT inválido";
  }
  
  if (paso1.directiva && Array.isArray(paso1.directiva)) {
    paso1.directiva.forEach((row, index) => {
      if (index < 3) {
        if (!row.cargo?.trim() || !row.nombre?.trim() || !row.cedula?.trim() || !row.telefono?.trim()) {
          errors.paso1 = "El Paso 1 está incompleto (Faltan datos en la directiva)";
        }
      }
    });
  } else {
    errors.paso1 = "El Paso 1 está incompleto (Falta información de la directiva)";
  }

  // Paso 2
  const paso2 = allData.paso2?.formData || {};
  const reqPaso2 = ['nombre', 'rut', 'domicilio', 'telefono', 'correo', 'correo_confirmacion'];
  reqPaso2.forEach(field => {
    if (!paso2[field]?.toString().trim()) errors.paso2 = `El Paso 2 está incompleto (falta ${field})`;
  });
  
  if (paso2.correo && paso2.correo_confirmacion && paso2.correo !== paso2.correo_confirmacion) {
    errors.paso2 = "El Paso 2 tiene correos que no coinciden";
  }
  
  const hasDocPaso2 = allData.paso2?.files?.documento_representacion || paso2.documento_representacion;
  if (!hasDocPaso2) errors.paso2 = "El Paso 2 está incompleto (Falta documento de representación)";

  // Paso 3
  const paso3 = allData.paso3?.formData || {};
  if (!paso3.areas_destino || paso3.areas_destino.length === 0) {
    errors.paso3 = "El Paso 3 está incompleto (Debe seleccionar al menos 1 área de destino)";
  }
  if (!paso3.colaboracion_municipal?.trim()) {
    errors.paso3 = "El Paso 3 está incompleto (Debe describir la forma de colaboración)";
  }

  // Paso 4
  const paso4 = allData.paso4?.formData || {};
  if (!paso4.monto_total?.toString().trim() || !paso4.plazo_maximo?.trim()) {
    errors.paso4 = "El Paso 4 está incompleto (Faltan monto o plazo)";
  }
  
  const parseCurrency = (val) => {
    if (!val) return 0;
    const num = parseInt(val.toString().replace(/[^0-9-]/g, ""), 10);
    return isNaN(num) ? 0 : num;
  };
  
  if (paso4.programa_caja) {
    const values = Object.values(paso4.programa_caja);
    let sum = 0;
    values.forEach(element => {
      let val = parseCurrency(element);
      if (val > 0) sum += val;
    });
    
    if (sum !== parseCurrency(paso4.monto_total)) {
      errors.paso4 = "El Paso 4 tiene errores (Total de programa de caja debe coincidir con monto total)";
    }
  } else {
    errors.paso4 = "El Paso 4 está incompleto (Falta programa de caja)";
  }

  // Paso 5
  const paso5 = allData.paso5?.formData || {};
  if (paso5.haParticipado !== false) {
    if (!paso5.historial_proyectos || !Array.isArray(paso5.historial_proyectos)) {
      errors.paso5 = "El Paso 5 está incompleto (Falta historial de proyectos)";
    } else {
      const hasCompleteData = paso5.historial_proyectos.some(
        row => row.year && row.project && row.financing && row.amount && row.delivery_date && row.submission_date && row.website
      );
      if (!hasCompleteData) {
        errors.paso5 = "El Paso 5 está incompleto (Debe completar al menos un proyecto si indica que ha participado)";
      }
    }
  }

  // Paso 6 (Documentos)
  const filesPaso6 = allData.paso6?.files || {};
  const dataPaso6 = allData.paso6?.formData || {};
  const requiredDocs = [1, 2, 3, 4, 5, 8, 13, 14];
  requiredDocs.forEach(docNumber => {
    const fieldName = `doc${docNumber}`;
    const hasFile = filesPaso6[fieldName] || dataPaso6[fieldName] || (dataPaso6.documentos && dataPaso6.documentos[fieldName]);
    if (!hasFile) {
      errors.paso6 = `El Paso 6 está incompleto (Faltan documentos obligatorios, ej. doc${docNumber})`;
    }
  });

  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
};

// --- Validaciones Formulario 2B ---

export const validateForm2B = (allData) => {
  let errors = {};
  
  // Paso 1
  const paso1 = allData.paso1?.formData || {};
  if (!paso1.nombre_proyecto?.trim() || !paso1.direccion?.trim() || !paso1.lugar_ejecucion?.trim()) {
    errors.paso1 = "El Paso 1 está incompleto (Faltan campos obligatorios)";
  }
  
  // Paso 2
  const paso2 = allData.paso2?.formData || {};
  if (!paso2.diagnostico?.trim() || !paso2.problema?.trim() || !paso2.objetivo_general?.trim() || !paso2.justificacion?.trim()) {
    errors.paso2 = "El Paso 2 está incompleto (Faltan campos obligatorios)";
  }

  // Paso 3
  const paso3 = allData.paso3?.formData || {};
  if (!paso3.objetivos_especificos || !Array.isArray(paso3.objetivos_especificos) || paso3.objetivos_especificos.length === 0) {
    errors.paso3 = "El Paso 3 está incompleto (Al menos un objetivo específico es requerido)";
  } else {
    let hasOne = false;
    paso3.objetivos_especificos.forEach((obj) => {
      if (obj.objetivo?.trim() && obj.indicador?.trim() && obj.meta?.trim()) {
        hasOne = true;
      }
    });
    if (!hasOne) errors.paso3 = "El Paso 3 está incompleto (Complete al menos un objetivo específico)";
  }

  // Paso 4
  const paso4 = allData.paso4?.formData || {};
  if (!paso4.beneficiarios_directos_hombres?.toString().trim() || 
      !paso4.beneficiarios_directos_mujeres?.toString().trim() || 
      !paso4.beneficiarios_indirectos?.toString().trim() || 
      !paso4.caracteristicas_beneficiarios?.trim()) {
    errors.paso4 = "El Paso 4 está incompleto (Faltan beneficiarios)";
  }

  // Paso 5
  const paso5 = allData.paso5?.formData || {};
  if (!paso5.actividades || !Array.isArray(paso5.actividades) || paso5.actividades.length === 0) {
    errors.paso5 = "El Paso 5 está incompleto (Al menos una actividad es requerida)";
  } else {
    let hasOne = false;
    paso5.actividades.forEach((act) => {
      if (act.actividad?.trim() && act.fechaInicio?.trim() && act.fechaTermino?.trim() && act.responsable?.trim()) {
        hasOne = true;
      }
    });
    if (!hasOne) errors.paso5 = "El Paso 5 está incompleto (Complete todos los campos de al menos una actividad)";
  }

  // Paso 6
  const paso6 = allData.paso6?.formData || {};
  if (!paso6.resultados || !Array.isArray(paso6.resultados) || paso6.resultados.length === 0) {
    errors.paso6 = "El Paso 6 está incompleto (Al menos un resultado esperado es requerido)";
  } else {
    let hasOne = false;
    paso6.resultados.forEach((res) => {
      if (res.resultado?.trim() && res.nivelExito?.toString().trim() && res.mediosVerificacion?.trim()) {
        hasOne = true;
      }
    });
    if (!hasOne) errors.paso6 = "El Paso 6 está incompleto (Complete todos los campos de al menos un resultado esperado)";
  }

  // Paso 7
  const paso7 = allData.paso7?.formData || {};
  const cotizaciones = allData.paso7?.files?.cotizaciones || {};
  
  if (!paso7.presupuesto || !Array.isArray(paso7.presupuesto) || paso7.presupuesto.length === 0) {
    errors.paso7 = "El Paso 7 está incompleto (Presupuesto requerido)";
  } else {
    let hasAtLeastOneItem = false;
    let itemsError = false;
    let cotiError = false;

    paso7.presupuesto.forEach((categoria, catIdx) => {
      let hasItems = false;
      if (categoria.items && Array.isArray(categoria.items)) {
        categoria.items.forEach((item) => {
          const hasDetalle = item.detalle?.trim();
          const hasCantidad = item.cantidad?.toString().trim();
          const hasPrecio = item.precioUnitario?.toString().trim();
          if (hasDetalle || hasCantidad || hasPrecio) {
            hasAtLeastOneItem = true;
            hasItems = true;
            if (!hasDetalle || !hasCantidad || !hasPrecio) {
              itemsError = true;
            }
          }
        });
      }
      if (hasItems) {
        const catFiles = cotizaciones[catIdx] || (paso7.cotizaciones ? paso7.cotizaciones[catIdx] : []);
        if (!catFiles || catFiles.length < 1) {
          cotiError = true;
        }
      }
    });
    if (!hasAtLeastOneItem) errors.paso7 = "El Paso 7 está incompleto (Debe ingresar al menos un ítem en el presupuesto)";
    else if (itemsError) errors.paso7 = "El Paso 7 está incompleto (Faltan campos en los ítems ingresados)";
    else if (cotiError) errors.paso7 = "El Paso 7 está incompleto (Faltan cotizaciones para las categorías usadas)";
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
};
