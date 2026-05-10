/**
 * FormSection — Reusable section header for form steps.
 * Replaces the repeated h2 pattern at the top of every form step.
 */
const FormSection = ({ title, children }) => {
  return (
    <div className="max-w-6xl mx-auto p-6 bg-white rounded-lg">
      <h2 className="text-xl font-bold text-blue-800 mb-6 border-b-2 border-blue-200 pb-2">
        {title}
      </h2>
      <div>{children}</div>
    </div>
  );
};

export default FormSection;
