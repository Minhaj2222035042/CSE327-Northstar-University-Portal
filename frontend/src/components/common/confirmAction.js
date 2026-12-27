// Retain native keyboard handling and the existing browser confirmation workflow.
export function confirmAction(message) {
  return window.confirm(message);
}
