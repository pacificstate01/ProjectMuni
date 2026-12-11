import React, { createContext, useContext, useState } from 'react';

const FormContext = createContext();

export const FormProvider = ({ children }) => {
  const resetForm = (formName) => {
    // Define empty structure
    const emptyForm2A = {
      paso1: { formData: {}, files: {} },
      paso2: { formData: {}, files: {} },
      paso3: { formData: {}, files: {} },
      paso4: { formData: {}, files: {} },
      paso5: { formData: {}, files: {} },
      paso6: { formData: {}, files: {} }
    };
    
    const emptyForm2B = {
      paso1: { formData: {}, files: {} },
      paso2: { formData: {}, files: {} },
      paso3: { formData: {}, files: {} },
      paso4: { formData: {}, files: {} },
      paso5: { formData: {}, files: {} },
      paso6: { formData: {}, files: {} },
      paso7: { formData: {}, files: {} }
    };

    setAllFormsData(prev => ({
      ...prev,
      [formName]: formName === 'form2A' ? emptyForm2A : emptyForm2B
    }));
  };
  const [allFormsData, setAllFormsData] = useState({
    form2A:{
      paso1: { formData: {}, files: {} },
      paso2: { formData: {}, files: {} },
      paso3: { formData: {}, files: {} },
      paso4: { formData: {}, files: {} },
      paso5: { formData: {}, files: {} },
      paso6: { formData: {}, files: {} }
    },
    form2B:{
      paso1: { formData: {}, files: {} },
      paso2: { formData: {}, files: {} },
      paso3: { formData: {}, files: {} },
      paso4: { formData: {}, files: {} },
      paso5: { formData: {}, files: {} },
      paso6: { formData: {}, files: {} },
      paso7: { formData: {}, files: {} }
    }
  });

  const updateStepFormData = (formName, step, field, value) => {
    setAllFormsData(prev => ({
      ...prev,
      [formName]: {
        ...prev[formName],
        [step]: {
          ...prev[formName][step],
          formData: {
            ...prev[formName][step].formData,
            [field]: value
          }
        }
      }
    }));
  };
  
  const updateStepFile = (formName, step, fieldName, file) => {
    setAllFormsData(prev => ({
      ...prev,
      [formName]: {
        ...prev[formName],
        [step]: {
          ...prev[formName][step],
          files: {
            ...prev[formName][step].files,
            [fieldName]: file
          }
        }
      }
    }));
  };
  

  const updateFormData = (formName, step, data) => {
    setAllFormsData(prev => ({
      ...prev,
      [formName]: {
        ...prev[formName],
        [step]: {
          ...prev[formName][step], 
          ...data 
        }
      }
    }));
  };

  const getFormData = (formName) => {
    return allFormsData[formName];
  };
  
  const getAllFormsData = () => {
    return allFormsData;
  };

    // Development-only helpers for demos and QA (never in the production build): they
    // fill both forms in memory with data the server accepts (same as the backend's
    // subvencion/datos_ejemplo.py). Files can't be faked: attach the documents of
    // F-2.A steps 2 and 6 and the cotizaciones of F-2.B step 7 before sending.
    if (import.meta.env.DEV && typeof window !== 'undefined') {
      const hoy = new Date();
      const isoHoy = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
      const mes = (desplazamiento) => {
        const d = new Date(hoy.getFullYear(), hoy.getMonth() + desplazamiento, 1);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      };
      const miembro = (cargo, nombre, cedula, cedula_body, cedula_dv) =>
        ({ cargo, nombre, cedula, cedula_body, cedula_dv, telefono: "87654321" });

      window.__fillF2A = () => {
        const dummyF2A = {
          paso1: {
            formData: {
              institucion: "Junta de Vecinos El Progreso", numero_decreto: "12345", entidad_decreto: "Municipalidad",
              fecha_decreto: "2020-01-01", rut: "76.354.771-K", rut_body: "76.354.771", rut_dv: "K",
              domicilio: "Calle Bolognesi 123", telefono: "87654321",
              correo: "contacto@elprogreso.cl", correo_confirmacion: "contacto@elprogreso.cl", banco: "BE",
              tipo_cuenta: "Corriente", numero_cuenta: "87654321",
              objetivos: "Promover el desarrollo social, cultural y deportivo de los vecinos del sector.",
              certificado_numero: "999", certificado_fecha: isoHoy, certificado_institucion: "Registro Civil",
              directiva: [
                miembro("Presidente", "Juan Pérez", "11.111.111-1", "11.111.111", "1"),
                miembro("Tesorero", "Carlos Díaz", "12.345.678-5", "12.345.678", "5"),
                miembro("Secretario", "María López", "9.876.543-3", "9.876.543", "3"),
              ]
            }, files: {}
          },
          paso2: {
            formData: {
              nombre: "Juan Pérez", rut: "11.111.111-1", rut_body: "11.111.111", rut_dv: "1",
              domicilio: "Calle 18 de Septiembre 1234", comuna: "Arica", telefono: "87654321",
              correo: "juan.perez@elprogreso.cl", correo_confirmacion: "juan.perez@elprogreso.cl",
            }, files: {}
          },
          paso3: {
            formData: {
              areas_destino: ["Turismo, deporte y recreación"],
              colaboracion_municipal: "Organiza actividades deportivas abiertas a la comunidad junto a la municipalidad.",
            }, files: {}
          },
          paso4: {
            formData: {
              monto_total: "1.000.000", numero_cuotas: "2", plazo_maximo: "10 días hábiles antes de la siguiente cuota.",
              programa_caja: { enero: "600.000", febrero: "400.000" }
            }, files: {}
          },
          paso5: {
            formData: { haParticipado: false, historial_proyectos: [] }, files: {}
          },
          paso6: {
            formData: { no_residente: false }, files: {}
          }
        };
        setAllFormsData(prev => ({ ...prev, form2A: dummyF2A }));
        console.log("F-2.A rellenado en memoria. Falta adjuntar los documentos de los pasos 2 y 6.");
      };

      window.__fillF2B = () => {
        const dummyF2B = {
          paso1: {
            formData: {
              titulo: "Escuela de fútbol para niños y niñas del sector",
              pregunta1: "Faltan espacios de encuentro y actividades para los vecinos del sector.",
              pregunta2: "Los niños y jóvenes no tienen actividades deportivas cerca de sus casas.",
              pregunta3: "Fortalece la vida comunitaria y la participación de los vecinos.",
              pregunta4: "El sector seguiría sin actividades y con poca participación vecinal.",
              informacionRelevante: "",
            }, files: {}
          },
          paso2: {
            formData: {
              objetivoGeneral: "Ejecutar una escuela de fútbol gratuita para los vecinos del sector",
              objetivosEspecificos: ["Realizar entrenamientos semanales para niños y niñas"],
            }, files: {}
          },
          paso3: {
            formData: {
              numeroBeneficiariosDirectos: "40",
              caracteristicasBeneficiariosDirectos: "Niños y niñas de 8 a 14 años que viven en el sector",
              numeroBeneficiariosIndirectos: "120",
              caracteristicasBeneficiariosIndirectos: "Las familias de los niños y la comunidad del barrio",
            }, files: {}
          },
          paso4: {
            formData: {
              organizacionSinSede: "", criteriosSeleccionados: ["genero"],
              accionGenero: "Equipos mixtos y la misma cantidad de cupos para niños y niñas",
            }, files: {}
          },
          paso5: {
            formData: {
              actividades: [{
                actividad: "Entrenamientos semanales de fútbol", fechaInicio: mes(1), fechaTermino: mes(4),
                responsable: "Directiva", antecedente: "",
              }],
              planDifusion: {
                registroFotografico: "Fotografías de cada entrenamiento y del cierre",
                mediosDifusion: "Redes sociales y afiches en la sede vecinal",
                hitoComunicacional: "Campeonato de cierre abierto a la comunidad",
              },
            }, files: {}
          },
          paso6: {
            formData: {
              resultados: [{ resultado: "Niños y niñas asisten a los entrenamientos", nivelExito: "80",
                mediosVerificacion: "Listas de asistencia firmadas" }],
            }, files: {}
          },
          paso7: {
            formData: {
              incluyeServiciosHonorarios: false,
              justificacionServicios: { descripcion: "", archivos: [] },
              justificacionRemuneraciones: { descripcion: "", archivos: [] },
              presupuesto: [{ categoria: "Otros (especificar).", items: [
                { detalle: "Balones e implementación deportiva", cantidad: "2", precioUnitario: "500000", valorTotal: "1000000" },
              ] }],
            }, files: {}
          }
        };
        setAllFormsData(prev => ({ ...prev, form2B: dummyF2B }));
        console.log("F-2.B rellenado en memoria. Falta adjuntar la cotización del paso 7.");
      };
    }

  return (
    <FormContext.Provider value={{
      updateStepFormData,
      updateStepFile,
      updateFormData, 
      getFormData,
      getAllFormsData,
      resetForm,
    }}>
      {children}
    </FormContext.Provider>
  );
};

export const useForm = () => {
  return useContext(FormContext);
}