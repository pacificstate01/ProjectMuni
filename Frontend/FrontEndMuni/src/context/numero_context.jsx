import React, { createContext, useContext, useState } from 'react';


const FormContext = createContext();

// Create the provider component
export const FormProvider = ({ children }) => {
  const [stepData, setStepData] = useState({
    paso1: { formData: {}, files: {} },
    paso2: { formData: {}, files: {} },
    paso3: { formData: {}, files: {} },
    paso4: { formData: {}, files: {} },
    paso5: { formData: {}, files: {} },
    paso6: { formData: {}, files: {} }

  });

  const updateStepFormData = (step, field, value) => {
    setStepData(prev => ({
      ...prev,
      [step]:{
        ...prev[step],
        formData: {
          ...prev[step].formData,
          [field]: value
        }
      }
    }));
  };
  const updateStepFile = (step, fieldName, file) => {
    setStepData(prev => ({
      ...prev,
      [step]: {
        ...prev[step],
        files: {
          ...prev[step].files,
          [fieldName]: file
        }
      }
    }));
  };

  const getAllData = () => {
    return stepData;
  };


  return (
    <FormContext.Provider value={{ 
      stepData, 
      updateStepFormData, 
      updateStepFile,
      getAllData,
    }}>
      {children}
    </FormContext.Provider>
  );
};

export const useForm = () => {
  return useContext(FormContext);
}