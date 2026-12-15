export const REVIEW_HEADING = "Review your resume";

export function journeyStepOrder(jobCount: number): number[] {
  const steps = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  return jobCount > 0 ? steps : steps.filter((step) => step !== 4);
}

export function contactRequirements({
  name,
  email,
  phone,
}: {
  name: string;
  email: string;
  phone: string;
}) {
  return {
    hasName: Boolean(name.trim()),
    hasContact: Boolean(email.trim() || phone.trim()),
  };
}
