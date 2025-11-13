import React, { createContext, useContext, useState } from 'react';


const FormContext = createContext();

// Create the provider component
export const FormProvider = ({ children }) => {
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
      getFormData,
      getAllFormsData,
    }}>
      {children}
    </FormContext.Provider>
  );
};

export const useForm = () => {
  return useContext(FormContext);
}