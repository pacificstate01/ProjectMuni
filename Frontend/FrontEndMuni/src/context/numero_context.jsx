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

    // Funciones globales de ayuda para demos y QA
    if (import.meta.env.DEV && typeof window !== 'undefined') {
      window.__fillF2A = () => {
        const dummyF2A = {
          paso1: {
            formData: {
              institucion: "Junta de Vecinos El Progreso", numero_decreto: "12345", entidad_decreto: "Municipalidad",
              fecha_decreto: "2020-01-01", rut: "11.111.111-1", domicilio: "Calle Falsa 123", telefono: "+56 9 8765 4321",
              correo: "test@muni.cl", correo_confirmacion: "test@muni.cl", banco: "BE", tipo_cuenta: "Corriente",
              numero_cuenta: "+56 9 8765 4321", objetivos: "Mejorar la comunidad", certificado_numero: "999",
              certificado_fecha: new Date().toISOString().split('T')[0], certificado_institucion: "Registro Civil",
              directiva: [
                { cargo: "Presidente", nombre: "Juan Perez", cedula: "11.111.111-1", telefono: "+56 9 8765 4321", correo: "jp@muni.cl" },
                { cargo: "Secretario", nombre: "Maria Lopez", cedula: "22.222.222-2", telefono: "+56 9 8765 4321", correo: "ml@muni.cl" },
                { cargo: "Tesorero", nombre: "Carlos Diaz", cedula: "33.333.333-3", telefono: "+56 9 8765 4321", correo: "cd@muni.cl" }
              ]
            }, files: {}
          },
          paso2: {
            formData: {
              nombre: "Representante Legal", rut: "11.111.111-1", domicilio: "Calle 123", telefono: "+56 9 8765 4321",
              correo: "rep@muni.cl", correo_confirmacion: "rep@muni.cl",
              documento_representacion: "url_ficticia.pdf" // Simulando que el archivo ya existe en DB
            }, files: {}
          },
          paso3: {
            formData: { areas_destino: ["Deporte y recreación"], colaboracion_municipal: "Organizar eventos" }, files: {}
          },
          paso4: {
            formData: {
              monto_total: 1000000, plazo_maximo: "3 meses",
              programa_caja: { mes1: 1000000, mes2: 0, mes3: 0, mes4: 0, mes5: 0, mes6: 0 }
            }, files: {}
          },
          paso5: {
            formData: { haParticipado: false }, files: {}
          },
          paso6: {
            formData: {
              // Simulamos que los documentos ya están subidos cargando URLs previas
              documentos: {
                doc1: "url.pdf", doc2: "url.pdf", doc3: "url.pdf", doc4: "url.pdf", doc5: "url.pdf",
                doc8: "url.pdf", doc13: "url.pdf", doc14: "url.pdf"
              }
            }, files: {}
          }
        };
        setAllFormsData(prev => ({ ...prev, form2A: dummyF2A }));
        console.log("¡Formulario 2A rellenado mágicamente en memoria!");
      };

      window.__fillF2B = () => {
        const dummyF2B = {
          paso1: {
            formData: { nombre_proyecto: "Proyecto Demo 2B", direccion: "Calle 123", lugar_ejecucion: "Sede" }, files: {}
          },
          paso2: {
            formData: { diagnostico: "Diag", problema: "Prob", objetivo_general: "Obj", justificacion: "Just" }, files: {}
          },
          paso3: {
            formData: { objetivos_especificos: [{ objetivo: "Obj 1", indicador: "Ind 1", meta: "Meta 1" }] }, files: {}
          },
          paso4: {
            formData: {
              beneficiarios_directos_hombres: 10, beneficiarios_directos_mujeres: 10, beneficiarios_indirectos: 20,
              caracteristicas_beneficiarios: "Vecinos del sector"
            }, files: {}
          },
          paso5: {
            formData: {
              actividades: [{ actividad: "Act 1", fechaInicio: "2024-01-01", fechaTermino: "2024-12-31", responsable: "Juan" }]
            }, files: {}
          },
          paso6: {
            formData: { resultados: [{ resultado: "Res 1", nivelExito: 100, mediosVerificacion: "Fotos" }] }, files: {}
          },
          paso7: {
            formData: {
              incluyeServiciosHonorarios: false,
              justificacionServicios: { descripcion: "", archivos: [] },
              justificacionRemuneraciones: { descripcion: "", archivos: [] },
              presupuesto: [{ categoria: "Inversión", items: [{ detalle: "Equipamiento", cantidad: 2, precioUnitario: 500000, valorTotal: "1000000" }] }],
              cotizaciones: { 0: ["url.pdf"] }
            }, files: {}
          }
        };
        setAllFormsData(prev => ({ ...prev, form2B: dummyF2B }));
        console.log("¡Formulario 2B rellenado mágicamente en memoria!");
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