import React, { useState, useEffect } from 'react';
import { Campo } from "../../components/forms";
import { useForm } from "../../context/numero_context";
import { useOutletContext } from "react-router-dom";
import SmartFileInput from '../../components/forms/SmartFileInput';
import { useCampoBloqueado } from "../../context/SubsanacionContext";
import { soloLetras, soloDireccion } from "../../utils/formHelpers";
import { Obligatorio } from "../../components/forms/Obligatorio";
import { DOCUMENTOS_PASO6, documentosObligatorios } from "../../constants/documentosForm2A";

const Formulario2A6 = () => {
  const { concursoId } = useOutletContext();
  const { updateStepFormData, updateStepFile, getFormData } = useForm();
  const bloqueado = useCampoBloqueado();
  const MAX_FILE_SIZE = 10 * 1024 * 1024;
  const stepData = getFormData('form2A').paso6 || {};
  const dbData = stepData.formData || {};    // URLs from Database
  const contextFiles = stepData.files || {}; // New File Objects
  // Step 5's answer decides whether the rendiciones (and their online constancia) apply
  const haParticipado = getFormData('form2A').paso5?.formData?.haParticipado;

  const [localFormData, setLocalFormData] = useState({
    concurso_id: concursoId,
    no_residente: dbData?.no_residente ?? false,
    comuna_actual: "",
    domicilio_actual: "",
    documentos: {},
    fecha_presentacion: { dia: '', mes: '', año: '' },
    representante_legal: '',
    ...dbData
  });

  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (concursoId) {
      setLocalFormData(prev => ({ ...prev, concurso_id: concursoId }));
      updateStepFormData('form2A', 'paso6', 'concurso_id', concursoId);
    }
  }, [concursoId]);

  // Validation Listener
  useEffect(() => {
    const handleValidateStep = (event) => {
      if (event.detail.step === 'paso6') {
        const isValid = validateForm();
        window.dispatchEvent(new CustomEvent('stepValidation', {
          detail: { step: 'paso6', isValid: isValid, errors: errors }
        }));
      }
    };
    window.addEventListener('validateStep', handleValidateStep);
    return () => window.removeEventListener('validateStep', handleValidateStep);
  }, [localFormData, contextFiles, dbData, haParticipado]); // Depend on everything



    const handleRadioChange = (value) => {
    setLocalFormData(prev => ({
      ...prev,
      no_residente: value
    }));
    updateStepFormData("form2A", "paso6", "no_residente", value);
  };



  // 2. Simplified File Handler
  const handleFileChange = (docNumber, file) => {
    const fieldName = `doc${docNumber}`;

    // Update Context (Source of Truth for New Files)
    updateStepFile('form2A', 'paso6', fieldName, file);

    // Clear Error
    if (errors[fieldName]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[fieldName];
        return newErrors;
      });
    }
  };

  const handleTextChange = (field, valor) => {
    const value = field === "comuna_actual" ? soloLetras(valor) : soloDireccion(valor);
    setLocalFormData(prev => ({ ...prev, [field]: value }));
    updateStepFormData('form2A', 'paso6', field, value);
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: null }));
  };

  const validateForm = () => {
    const newErrors = {};
    if (!concursoId) newErrors.concurso_id = "ID del concurso no encontrado";

    // The same list the server asks for (subvencion/reglas.py)
    documentosObligatorios(haParticipado, (campo) => bloqueado(campo)).forEach(docNumber => {
      const fieldName = `doc${docNumber}`;
      const hasNew = contextFiles[fieldName];
      const hasOld = dbData[fieldName] || (dbData.documentos && dbData.documentos[fieldName]);

      if (!hasNew && !hasOld) {
        newErrors[fieldName] = "Documento requerido";
      }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };
  const handleFileError = (errors) => {
    setErrors(prev =>({
      ...prev,
      [errors.field]: errors.message
    }));
  };
  const getError = (field) => errors[field];

  // One row of the checklist: the upload box and what the document is
  const FileUploadWithLabel = ({ doc }) => {
    const fieldName = `doc${doc.n}`;
    const error = getError(fieldName);
    // Documents 6 and 7 are about earlier municipal funds: they don't apply to an
    // organization that, in step 5, says it hasn't taken part in programs before
    const noCorresponde = doc.soloSiParticipo && haParticipado === false;
    const obligatorio = !doc.opcional && !noCorresponde;

    // Resolve URL from DB (handle both flat and nested structures to be safe)
    const currentUrl = dbData[fieldName] || (dbData.documentos ? dbData.documentos[fieldName] : null);

    return (
      <tr className={noCorresponde ? "bg-gray-50" : "hover:bg-gray-50"}>
        <td className="border border-gray-300 p-4 w-1/3">
          {noCorresponde ? (
            <p className="text-sm text-gray-500 italic">
              No corresponde: en el paso 5 indicó que la organización no ha participado en programas anteriores.
            </p>
          ) : (
            <SmartFileInput
              label=""
              name={fieldName}
              currentFileUrl={currentUrl}
              newFile={contextFiles[fieldName]}
              onChange={(_campo, file) => handleFileChange(doc.n, file)}
              maxSize = {MAX_FILE_SIZE}
              onError = {handleFileError}
            />
          )}
          {error && <p className="text-lg text-red-500 mt-1">{error}</p>}
        </td>
        <td className={`border border-gray-300 px-4 py-3 align-middle text-sm ${noCorresponde ? "text-gray-400" : "text-gray-700"}`}>
          {doc.texto}
          {obligatorio && <Obligatorio />}
          {doc.opcional && !noCorresponde && <span className="ml-2 text-xs font-semibold text-gray-500">(Opcional)</span>}
          {doc.nota && !noCorresponde && <p className="text-xs text-gray-500 mt-1">{doc.nota}</p>}
        </td>
      </tr>
    );
  };

  return (
    <div className="w-full mx-auto p-6 bg-white space-y-8">

      {/* Non-Resident Info */}
      <div className={`border rounded-lg p-6 ${getError('no_residente_info') ? 'border-red-500 bg-red-50' : 'border-gray-300'}`}>
        <h2 className="text-lg font-bold mb-4">VI.- INSTITUCIONES QUE NO TENGAN DOMICILIO EN LA COMUNA<Obligatorio /></h2>
          <div className="mb-6 bg-white p-4 rounded-lg space-y-3">
          <p className="text-sm text-gray-600 mb-2">
            ¿La institución tiene domicilio en la comuna?
          </p>

          <Campo name="no_residente" className="space-y-3">
          {/* Opción 1: Sí tiene */}
          <label className="flex items-center space-x-3 cursor-pointer">
            <input
              type="radio"
              name="no_residente"
              checked={localFormData.no_residente === false}
              onChange={() => handleRadioChange(false)}
              className="w-5 h-5 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-gray-700">Sí tiene domicilio en la comuna</span>
          </label>

          {/* Opción 2: No tiene */}
          <label className="flex items-center space-x-3 cursor-pointer">
            <input
              type="radio"
              name="no_residente"
              checked={localFormData.no_residente === true}
              onChange={() => handleRadioChange(true)}
              className="w-5 h-5 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-gray-700">No tiene domicilio en la comuna</span>
          </label>
          </Campo>

          {/* Conditional address fields for non-residents */}
          {localFormData.no_residente === true && (
            <div className="mt-4 p-4 bg-gray-50 rounded-lg border border-gray-200 space-y-3">
              <p className="text-sm font-medium text-gray-700">Indique la ubicación actual de la institución:</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Campo name="comuna_actual">
                  <label className="block text-sm text-gray-600 mb-1">Comuna actual</label>
                  <input
                    type="text"
                    value={localFormData.comuna_actual || ""}
                    onChange={(e) => handleTextChange("comuna_actual", e.target.value)}
                    placeholder="Ej: Putre"
                    maxLength={100}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    style={{ color: "#000" }}
                  />
                </Campo>
                <Campo name="domicilio_actual">
                  <label className="block text-sm text-gray-600 mb-1">Domicilio actual</label>
                  <input
                    type="text"
                    value={localFormData.domicilio_actual || ""}
                    onChange={(e) => handleTextChange("domicilio_actual", e.target.value)}
                    placeholder="Ej: Calle Baquedano 123"
                    maxLength={255}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    style={{ color: "#000" }}
                  />
                </Campo>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Documents Table */}
      <div className="text-black border border-gray-300 rounded-lg overflow-hidden">
        <h2 className="text-blue-800 text-lg font-bold p-4 bg-gray-50 border-b border-gray-300">
          ANTECEDENTES QUE ADJUNTA:
        </h2>
        <p className="px-4 pt-3 text-sm text-gray-600">
          Los documentos con <span className="text-red-600 font-bold">*</span> son obligatorios; los marcados
          «(Opcional)» puede adjuntarlos si los tiene.
        </p>
        <div className="overflow-x-auto p-4 pt-3">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="border border-gray-300 px-4 py-2 font-semibold text-center w-1/3">CHECK LIST DE DOCUMENTO(S)</th>
                <th className="border border-gray-300 px-4 py-2 font-semibold text-center">DOCUMENTO QUE PRESENTA</th>
              </tr>
            </thead>
            <tbody>
              {DOCUMENTOS_PASO6.map((doc) => <FileUploadWithLabel key={doc.n} doc={doc} />)}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ends after Documents Table */}
    </div>
  );
}

export default Formulario2A6;
