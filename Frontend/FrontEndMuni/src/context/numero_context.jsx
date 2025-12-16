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
      // If formName is provided, reset only that one. Otherwise, reset both? 
      // For safety, let's just reset the specific one requested.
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