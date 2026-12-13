import type { Project, Building } from '../types/resourceloop';

/** Versioned scope: never read ambiguous legacy keys shared by pilot cases. */
export function localPhotoScope(project: Pick<Project, 'id' | 'demoLabel'>, building: Pick<Building, 'id'>): string {
  const pilotCase = project.demoLabel === 'PILOT X' || project.demoLabel === 'PILOT Y' ? project.demoLabel : null;
  return JSON.stringify(['geophoto-v2', pilotCase, project.id, building.id]);
}
