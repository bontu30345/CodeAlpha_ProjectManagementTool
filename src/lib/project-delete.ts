export function isDeleteConfirmed(typed: string, projectName: string): boolean {
  return projectName.length > 0 && typed.trim().length > 0 && typed.trim() === projectName;
}
