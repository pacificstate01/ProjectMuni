import React, { createContext, useContext, useState } from 'react';

const FormContext = createContext();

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

  // 1. Existing function for single inputs (don't touch)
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
  
  // 2. Existing function for files (don't touch)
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
  
  // --- 3. NEW FUNCTION: Bulk Update (The Fix) ---
  // This is what Form2ALayout calls to load the saved draft
  const updateFormData = (formName, step, data) => {
    setAllFormsData(prev => ({
      ...prev,
      [formName]: {
        ...prev[formName],
        [step]: {
          ...prev[formName][step], // Keep existing files/structure
          ...data // Merge new data (e.g. { formData: { ... } })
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
      updateFormData, // <--- IMPORTANT: Added to export list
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