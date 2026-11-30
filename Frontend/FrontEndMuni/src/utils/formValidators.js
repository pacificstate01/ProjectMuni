import { isValidEmail, isValidRut, isValidPhone } from "./formHelpers";
import { esBancoValido } from "../constants/bancos";
import { esEntidadValida } from "../constants/entidadesDecreto";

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

  if (paso1.entidad_decreto && !esEntidadValida(paso1.entidad_decreto)) {
    errors.paso1 = "El Paso 1 tiene una entidad que otorga el decreto que ya no está en la lista: seleccione una";
  }
  if (paso1.correo && !isValidEmail(paso1.correo)) {
    errors.paso1 = "El Paso 1 tiene un correo inválido";
  }
  if (paso1.correo && paso1.correo_confirmacion && paso1.correo !== paso1.correo_confirmacion) {
    errors.paso1 = "El Paso 1 tiene correos que no coinciden";
  }
  if (paso1.telefono && !isValidPhone(paso1.telefono)) {
    errors.paso1 = "El Paso 1 tiene un teléfono inválido (formato +56 9 1234 5678)";
  }
  if (paso1.rut && !isValidRut(paso1.rut)) {
    errors.paso1 = "El Paso 1 tiene un formato de RUT inválido";
  }
  if (paso1.banco && !esBancoValido(paso1.banco)) {
    errors.paso1 = "El Paso 1 tiene un banco que ya no está en la lista: seleccione un banco fiscalizado por la CMF";
  }
  
  if (paso1.directiva && Array.isArray(paso1.directiva)) {
    paso1.directiva.forEach((row, index) => {
      if (index < 3) {
        if (!row.cargo?.trim() || !row.nombre?.trim() || !row.cedula?.trim() || !row.telefono?.trim()) {
          errors.paso1 = "El Paso 1 está incompleto (Faltan datos en la directiva)";
        }
      }
      if (row.telefono?.trim() && !isValidPhone(row.telefono)) {
        errors.paso1 = "El Paso 1 tiene un teléfono inválido en la directiva (formato +56 9 1234 5678)";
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
  if (paso2.telefono && !isValidPhone(paso2.telefono)) {
    errors.paso2 = "El Paso 2 tiene un teléfono inválido (formato +56 9 1234 5678)";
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

// --- Coincidencia de montos F-2.A (Paso 4) vs F-2.B (Paso 7) ---

/** Whole CLP amount: "." is a thousands separator ("10.000" -> 10000). */
export const toNumber = (val) => parseInt(String(val ?? "").replace(/[^0-9]/g, ""), 10) || 0;

/** Total of the F-2.B budget, recomputed from quantity x unit price. */
export const totalPresupuesto2B = (paso7) =>
  Math.round(
    (paso7?.presupuesto || []).reduce(
      (acc, cat) =>
        acc + (cat?.items || []).reduce((s, i) => s + toNumber(i.cantidad) * toNumber(i.precioUnitario), 0),
      0,
    ),
  );

/** "1. Monto Total solicitado" of F-2.A step 4 (formatted es-CL, e.g. "1.500.000"). */
export const montoSolicitado2A = (paso4) =>
  parseInt(String(paso4?.monto_total ?? "").replace(/[^0-9]/g, ""), 10) || 0;

/** Message when the two amounts do not match, otherwise null. */
export const errorCoincidenciaMontos = (paso4, paso7) => {
  const monto = montoSolicitado2A(paso4);
  if (monto <= 0) return "Primero debe ingresar el monto total solicitado en el Formulario F-2.A, Paso 4";
  const total = totalPresupuesto2B(paso7);
  if (total !== monto) {
    return `El total del presupuesto ($${total.toLocaleString("es-CL")}) debe coincidir con el monto solicitado en el F-2.A ($${monto.toLocaleString("es-CL")})`;
  }
  return null;
};

export const validateForm2B = (allData, form2AData) => {
  let errors = {};
  
  // Paso 1 (Formulario2B1)
  const paso1 = allData.paso1?.formData || {};
  if (!paso1.titulo?.trim() || ['pregunta1', 'pregunta2', 'pregunta3', 'pregunta4'].some(k => !paso1[k]?.trim())) {
    errors.paso1 = "El Paso 1 está incompleto (Faltan el título o las respuestas del diagnóstico)";
  }

  // Paso 2 (Formulario2B2)
  const paso2 = allData.paso2?.formData || {};
  const objetivos = Array.isArray(paso2.objetivosEspecificos) ? paso2.objetivosEspecificos : [];
  if (!paso2.objetivoGeneral?.trim() || !objetivos.some(o => typeof o === 'string' && o.trim())) {
    errors.paso2 = "El Paso 2 está incompleto (Faltan el objetivo general o un objetivo específico)";
  }

  // Paso 3 (Formulario2B3)
  const paso3 = allData.paso3?.formData || {};
  if (['numeroBeneficiariosDirectos', 'caracteristicasBeneficiariosDirectos', 'numeroBeneficiariosIndirectos', 'caracteristicasBeneficiariosIndirectos']
      .some(k => !paso3[k]?.toString().trim())) {
    errors.paso3 = "El Paso 3 está incompleto (Faltan datos de beneficiarios)";
  }

  // Paso 4 (Formulario2B4)
  const paso4 = allData.paso4?.formData || {};
  if (!Array.isArray(paso4.criteriosSeleccionados) || paso4.criteriosSeleccionados.length === 0) {
    errors.paso4 = "El Paso 4 está incompleto (Debe seleccionar al menos un criterio)";
  }

  // Paso 5 (Formulario2B5)
  const paso5 = allData.paso5?.formData || {};
  const actividadCompleta = (paso5.actividades || []).some(act =>
    act.actividad?.trim() && act.fechaInicio?.trim() && act.fechaTermino?.trim() && act.responsable?.trim()
  );
  if (!actividadCompleta) {
    errors.paso5 = "El Paso 5 está incompleto (Complete todos los campos de al menos una actividad)";
  }

  // Paso 6 (Formulario2B6)
  const paso6 = allData.paso6?.formData || {};
  const resultadoCompleto = (paso6.resultados || []).some(res =>
    res.resultado?.trim() && res.nivelExito?.toString().trim() && res.mediosVerificacion?.trim()
  );
  if (!resultadoCompleto) {
    errors.paso6 = "El Paso 6 está incompleto (Complete todos los campos de al menos un resultado esperado)";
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
    else {
      const errorMontos = errorCoincidenciaMontos(form2AData?.paso4?.formData, paso7);
      if (errorMontos) errors.paso7 = `El Paso 7 tiene errores (${errorMontos})`;
    }
  }

  // Paso 7: "¿contempla gasto en prestación de servicios (a honorarios)?" is mandatory
  if (!errors.paso7) {
    const incluye = paso7.incluyeServiciosHonorarios;
    if (typeof incluye !== "boolean") {
      errors.paso7 = "El Paso 7 está incompleto (Debe indicar si el proyecto contempla gasto en servicios a honorarios)";
    } else if (incluye) {
      const servicios = paso7.justificacionServicios || {};
      const remuneraciones = paso7.justificacionRemuneraciones || {};
      if (!servicios.descripcion?.trim() || !remuneraciones.descripcion?.trim()) {
        errors.paso7 = "El Paso 7 está incompleto (Falta la descripción de servicios o remuneraciones)";
      } else if (!servicios.archivos?.length || !remuneraciones.archivos?.length) {
        errors.paso7 = "El Paso 7 está incompleto (Faltan archivos de respaldo de servicios o remuneraciones)";
      }
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
};
