export const ValidateEnum = (value, allowedRefs, fieldName = "reference_document") => {
  if (!allowedRefs.includes(value)) {
    throw new Error(`${fieldName} harus salah satu dari: ${allowedRefs.join(", ")}`);
  }
};
