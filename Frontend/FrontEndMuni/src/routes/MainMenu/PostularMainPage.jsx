import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { formsAPI } from '../../services/api';

const PostularMainPage = () => {
  const { concursoId } = useParams();
  const navigate = useNavigate();
  
  const [concurso, setConcurso] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [hasForm2ADraft, setHasForm2ADraft] = useState(false);
  const [hasForm2BDraft, setHasForm2BDraft] = useState(false);
  const [hasExistingPostulacion, setHasExistingPostulacion] = useState(false);
  const [postulacionId, setPostulacionId] = useState(null);

  useEffect(() => {
    checkExistingPostulacion();
    fetchConcurso();
  }, [concursoId]);

  const fetchConcurso = async () => {
    try {
      const response = await api.get(`/concursos/${concursoId}/`);
      setConcurso(response.data);
    } catch (err) {
      console.error('Error fetching concurso:', err);
      setError('No se pudo cargar la información del concurso.');
    } finally {
      setLoading(false);
    }
  };

  const checkExistingPostulacion = async () => {
    try {
      // Check for existing postulaciones for this concurso
      const response = await api.get(`/postulaciones/?concurso=${concursoId}`);
      
      if (response.data && response.data.length > 0) {
        setHasExistingPostulacion(true);
        setPostulacionId(response.data[0].id);
      }
      
      // Check for existing form drafts
      await checkFormDrafts();
      
    } catch (err) {
      console.error('Error checking existing postulacion:', err);
    }
  };

  const checkFormDrafts = async () => {
    try {
      // Check Form2A drafts
      const form2AResponse = await formsAPI.getForm2ADrafts(concursoId);
      
      // Handle different response formats
      let form2ADrafts = [];
      if (Array.isArray(form2AResponse.data)) {
        form2ADrafts = form2AResponse.data;
      } else if (form2AResponse.data?.results) {
        form2ADrafts = form2AResponse.data.results;
      } else if (form2AResponse.data) {
        form2ADrafts = [form2AResponse.data];
      }
      
      const hasForm2ADraftResult = form2ADrafts.some(draft => draft.estado === 'borrador');
      setHasForm2ADraft(hasForm2ADraftResult);
      
      // Check Form2B drafts
      const form2BResponse = await formsAPI.getForm2BDrafts(concursoId);
      
      let form2BDrafts = [];
      if (Array.isArray(form2BResponse.data)) {
        form2BDrafts = form2BResponse.data;
      } else if (form2BResponse.data?.results) {
        form2BDrafts = form2BResponse.data.results;
      } else if (form2BResponse.data) {
        form2BDrafts = [form2BResponse.data];
      }
      
      const hasForm2BDraftResult = form2BDrafts.some(draft => draft.estado === 'borrador');
      setHasForm2BDraft(hasForm2BDraftResult);
      
    } catch (error) {
      console.error("Error checking form drafts:", error);
    }
  };

  const handleStartForm = (formType) => {
    if (formType === '2A') {
      navigate(`/form2a/${concursoId}`);
    } else if (formType === '2B') {
      navigate(`/form2b/${concursoId}`);
    }
  };

  const handleContinueDraft = (formType) => {
    if (formType === '2A') {
      navigate(`/form2a/${concursoId}`);
    } else if (formType === '2B') {
      navigate(`/form2b/${concursoId}`);
    }
  };

  const handleGoBack = () => {
    navigate('/postulaciones');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Cargando información del concurso...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-red-50 border border-red-200 rounded-lg p-8 max-w-md">
          <h2 className="text-xl font-bold text-red-700 mb-4">Error</h2>
          <p className="text-red-600 mb-4">{error}</p>
          <button
            onClick={handleGoBack}
            className="bg-red-600 hover:bg-red-700 text-white font-medium py-2 px-4 rounded"
          >
            Volver a Concursos
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-4">
              <img
                src="./images/cnca-footer.jpg"
                alt="Logo"
                className="h-auto w-auto"
              />
              <div className="text-left">
                <h1 className="text-xl font-bold text-gray-900">
                  Subsecretaría de las Culturas y las Artes
                </h1>
                <p className="text-sm text-gray-600">
                  Ministerio de las Culturas, las Artes y el Patrimonio
                </p>
                <p className="text-sm text-gray-600">
                  Sistemas de Postulaciones
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <button
              onClick={handleGoBack}
              className="text-blue-600 hover:text-blue-800 mb-4 flex items-center"
            >
              <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              Volver a Concursos
            </button>
            
            <h1 className="text-2xl font-bold text-gray-800 mb-2">
              {concurso?.nombre || 'Concurso'}
            </h1>
            
            <div className="flex items-center space-x-4 mb-4">
              <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
                {concurso?.fondo || 'Fondo'}
              </span>
              <span className="text-sm text-gray-600">
                ID: {concursoId}
              </span>
            </div>
            
            <p className="text-gray-600 mb-6">
              {concurso?.descripcion || 'Descripción del concurso'}
            </p>
            
            <div className="grid grid-cols-2 gap-4 text-sm text-gray-600">
              <div>
                <span className="font-medium">Fecha Apertura:</span>{' '}
                {concurso?.fecha_apertura ? new Date(concurso.fecha_apertura).toLocaleDateString() : 'N/A'}
              </div>
              <div>
                <span className="font-medium">Fecha Cierre:</span>{' '}
                {concurso?.fecha_cierre ? new Date(concurso.fecha_cierre).toLocaleDateString() : 'N/A'}
              </div>
            </div>
          </div>
        </div>

        {/* Form Selection */}
        <div className="mb-8">
          <h2 className="text-xl font-bold text-gray-800 mb-6">
            Formularios de Postulación
          </h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Form 2A Card */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">
                    Formulario F-2.A
                  </h3>
                  <p className="text-sm text-gray-600 mb-4">
                    Formulario general de postulación para organizaciones culturales.
                  </p>
                </div>
                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                  Obligatorio
                </span>
              </div>
              
              {hasForm2ADraft ? (
                <div className="space-y-3">
                  <div className="bg-yellow-50 border border-yellow-200 rounded-md p-3">
                    <p className="text-yellow-700 text-sm font-medium">
                      Tienes un borrador guardado
                    </p>
                  </div>
                  <button
                    onClick={() => handleContinueDraft('2A')}
                    className="w-full bg-yellow-600 hover:bg-yellow-700 text-white font-medium py-3 px-4 rounded transition-colors"
                  >
                    Continuar Borrador
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => handleStartForm('2A')}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-4 rounded transition-colors"
                >
                  Comenzar Formulario
                </button>
              )}
            </div>

            {/* Form 2B Card */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">
                    Formulario F-2.B
                  </h3>
                  <p className="text-sm text-gray-600 mb-4">
                    Formulario específico para proyectos de infraestructura y equipamiento.
                  </p>
                </div>
                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                  Obligatorio
                </span>
              </div>
              
              {hasForm2BDraft ? (
                <div className="space-y-3">
                  <div className="bg-yellow-50 border border-yellow-200 rounded-md p-3">
                    <p className="text-yellow-700 text-sm font-medium">
                      Tienes un borrador guardado
                    </p>
                  </div>
                  <button
                    onClick={() => handleContinueDraft('2B')}
                    className="w-full bg-yellow-600 hover:bg-yellow-700 text-white font-medium py-3 px-4 rounded transition-colors"
                  >
                    Continuar Borrador
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => handleStartForm('2B')}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-4 rounded transition-colors"
                >
                  Comenzar Formulario
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Instructions */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Instrucciones Importantes
          </h3>
          <ul className="space-y-2 text-gray-600">
            <li className="flex items-start">
              <svg className="w-5 h-5 text-green-500 mr-2 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              <span>Ambos formularios F-2.A y F-2.B son <strong>obligatorios</strong> para completar la postulación.</span>
            </li>
            <li className="flex items-start">
              <svg className="w-5 h-5 text-blue-500 mr-2 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                <circle cx="10" cy="10" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
              </svg>
              <span>Debes completar y enviar <strong>ambos formularios</strong> para que tu postulación sea válida.</span>
            </li>
            <li className="flex items-start">
              <svg className="w-5 h-5 text-yellow-500 mr-2 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-11a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V7z" clipRule="evenodd" />
              </svg>
              <span>Puedes guardar borradores y continuar más tarde.</span>
            </li>
            <li className="flex items-start">
              <svg className="w-5 h-5 text-red-500 mr-2 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              <span>Una vez enviados, los formularios no podrán ser modificados.</span>
            </li>
          </ul>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 mt-12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center text-sm text-gray-600">
            <div className="flex justify-center mb-4">
              <img
                src="./images/cnca-top.png"
                alt="Logo"
                className="h-6 w-auto"
              />
            </div>
            <p className="font-semibold mb-2">
              Ministerio de las Culturas, las Artes y el Patrimonio
            </p>
            <p className="mb-2">Gobierno de Chile</p>
            <div className="flex justify-center space-x-4 mt-4">
              <button className="text-blue-600 hover:text-blue-800 text-sm">
                Contactanos: Formulario de atención ciudadana
              </button>
              <button className="text-blue-600 hover:text-blue-800 text-sm">
                Política de Privacidad
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default PostularMainPage;