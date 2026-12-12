import {createPilotSeed} from '../data/pilotSeed';
import {isParticipantMode,participantCase} from '../lib/participantMode';
import {resolveBuildingSelection} from '../lib/workspaceSelection';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createDemoSeed } from '../data/demoSeed';
import type {
  AuditEvent,
  Building,
  Component,
  DecisionSnapshot,
  DocumentRecord,
  InspectionTask,
  LanguageCode,
  McdaWeights,
  Project,
  ReportArtifact,
  Scenario,
  UserRole,
  WorkspaceState,
} from '../types/resourceloop';

export type NavSection =
  | 'dashboard'
  | 'projects'
  | 'building_intelligence'
  | 'smart_scanner'
  | 'product_twin'
  | 'material_intelligence'
  | 'decision_compass'
  | 'scenario_comparison'
  | 'decision_memory'
  | 'data_trust'
  | 'reports'
  | 'settings';

const LOCAL_STORAGE_KEY = 'resourceloop_workspace_v1';
const PILOT_TAB_KEY = 'resourceloop_protected_pilot_tab_v2';

interface WorkspaceContextValue {
  state: WorkspaceState;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  activeNav: NavSection;
  setActiveNav: (nav: NavSection) => void;
  participantDiscoveryReady: boolean;
  setParticipantDiscoveryReady: (ready: boolean) => void;
  copilotOpen: boolean;
  setCopilotOpen: (open: boolean) => void;
  activeProject: Project | undefined;
  activeBuilding: Building | undefined;
  activeComponent: Component | undefined;
  selectContext: (projectId: string, buildingId?: string, componentId?: string) => void;
  createProject: (input: { name: string; description: string; isDemo?: boolean; street?: string; city?: string; postalCode?: string; constructionYear?: number | null }) => void;
  updateProject: (projectId: string, patch: Partial<Project>, auditDetails?: string) => void;
  archiveProject: (projectId: string) => void;
  updateBuilding: (projectId: string, buildingId: string, patch: Partial<Building>, auditDetails?: string) => void;
  addComponent: (projectId: string, component: Component) => void;
  updateComponent: (projectId: string, componentId: string, patch: Partial<Component>, auditDetails?: string) => void;
  addDocument: (projectId: string, doc: DocumentRecord) => void;
  upsertScenario: (projectId: string, scenario: Scenario, auditDetails?: string) => void;
  duplicateScenario: (projectId: string, scenarioId: string) => void;
  updateMcdaWeights: (projectId: string, weights: McdaWeights) => void;
  addInspectionTask: (projectId: string, task: InspectionTask) => void;
  updateInspectionTask: (projectId: string, taskId: string, patch: Partial<InspectionTask>) => void;
  addDecisionSnapshot: (projectId: string, snapshot: DecisionSnapshot) => void;
  updateDecisionApproval: (projectId: string, snapshotId: string, status: DecisionSnapshot['approval']['decisionStatus'], comment: string) => void;
  addReportArtifact: (report: ReportArtifact) => void;
  setUserRole: (role: UserRole) => void;
  resetDemoWorkspace: () => void;
  logAudit: (event: Omit<AuditEvent, 'id' | 'timestamp'>) => void;
  syncStatus: 'SAVED_LOCAL' | 'SAVING' | 'ERROR';
  restoreWorkspaceBackup: (id:string)=>Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const participant=isParticipantMode();
  const [state, setState] = useState<WorkspaceState>(() => {
    if(participant)return createPilotSeed(participantCase());
    try {
      const cached = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as WorkspaceState;
        if (parsed && Array.isArray(parsed.projects) && parsed.projects.length > 0) {
          return parsed;
        }
      }
    } catch {
      // Fallback to demo seed
    }
    return createDemoSeed();
  });

  const [language, setLanguage] = useState<LanguageCode>('de');
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [participantDiscoveryReady, setParticipantDiscoveryReady] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState<boolean>(false);
  const [syncStatus, setSyncStatus] = useState<'SAVED_LOCAL' | 'SAVING' | 'ERROR'>('SAVED_LOCAL');
  const [hydratedFromServer, setHydratedFromServer] = useState(false);
  const [pilotMode,setPilotMode]=useState(participant);
  const [pilotResetting,setPilotResetting]=useState(false);

  const revision=useRef<string|null>(null);
  const blocked=useRef(false);
  const queue=useRef<Promise<void>>(Promise.resolve());
  const generation=useRef(0);
  const [syncMessage,setSyncMessage]=useState('');
  const savedState=useRef<string|null>(null);
  const restoring=useRef(false);
  // Load before allowing any server writes. A failed read is not an empty workspace.
  useEffect(()=>{
    if(participant)return;
    let mounted=true;
    (async()=>{
      try{
        const health=await fetch('/api/health',{cache:'no-store'});
        if(!health.ok)throw Error('Pilot mode could not be established');
        const mode=await health.json();
        if(!mounted)return;
        if(typeof mode.pilotMode!=='boolean')throw Error('Invalid mode');
        setPilotMode(mode.pilotMode);
        if(mode.pilotMode){
          let local: WorkspaceState = createPilotSeed('X');
          try {
            const raw=sessionStorage.getItem(PILOT_TAB_KEY);
            if(raw){const parsed=JSON.parse(raw) as WorkspaceState;if(Array.isArray(parsed.projects)&&parsed.projects.length>0&&parsed.projects.every(p=>p.isDemo===true))local=parsed;}
          } catch { /* Start from synthetic seed if tab data is unreadable. */ }
          setState(local);
          setSyncStatus('SAVED_LOCAL');
          return;
        }
        const res=await fetch('/api/workspace',{cache:'no-store'});
        if(!res.ok&&res.status!==404)throw Error('Read failed');
        const data=await res.json();
        if(!mounted)return;
        if(res.status===404&&data.exists===false&&data.revision==='EMPTY')revision.current='EMPTY';
        else if(res.ok&&data.exists&&Array.isArray(data.state?.projects)&&/^[a-f0-9]{64}$/.test(data.revision)){
          revision.current=data.revision;
          setState(data.state);
        }else throw Error('Invalid response');
      }catch{if(mounted){blocked.current=true;setSyncStatus('ERROR');setSyncMessage('Serverstand konnte nicht geladen werden. Serverspeicherung gesperrt.');}}
      finally{if(mounted)setHydratedFromServer(true);}
    })();
    return()=>{mounted=false;};
  },[]);
  useEffect(()=>{
    if(participant||!hydratedFromServer||blocked.current)return;
    if(pilotMode){
      try{sessionStorage.setItem(PILOT_TAB_KEY,JSON.stringify(state));setSyncStatus('SAVED_LOCAL');setSyncMessage('');}
      catch{setSyncStatus('ERROR');setSyncMessage('Testsitzung konnte nicht im Browser gesichert werden. Entwurf vor Neuladen exportieren.');}
      return;
    }
    // Keep unsaved changes separate from the shared localStorage cache.
    try{sessionStorage.setItem(LOCAL_STORAGE_KEY+'_draft',JSON.stringify(state));}catch{}
    if(blocked.current||!revision.current)return;
    const seq=++generation.current;
    setSyncStatus('SAVING');
    const timer=setTimeout(()=>{
      queue.current=queue.current.then(async()=>{
        if(blocked.current||seq!==generation.current)return;
        try{
          const res=await fetch('/api/workspace',{method:'PUT',headers:{'Content-Type':'application/json','X-Workspace-Revision':revision.current!},body:JSON.stringify(state)});
          if(!res.ok){blocked.current=true;setSyncStatus('ERROR');setSyncMessage(res.status===409?'Speicherkonflikt: Ein anderer Browser hat neuere Daten gespeichert. Entwurf vor Neuladen exportieren.':'Serverspeicherung fehlgeschlagen. Entwurf vor Neuladen exportieren.');return;}
          const result=await res.json();
          if(!/^[a-f0-9]{64}$/.test(result.revision))throw Error('Invalid revision');
          revision.current=result.revision;
          savedState.current=JSON.stringify(state);
          try{localStorage.setItem(LOCAL_STORAGE_KEY,JSON.stringify(state));}catch{}
          if(seq===generation.current){setSyncStatus('SAVED_LOCAL');setSyncMessage('');}
        }catch{blocked.current=true;setSyncStatus('ERROR');setSyncMessage('Verbindung unterbrochen. Speicherstand unklar; Entwurf vor Neuladen exportieren.');}
      });
    },350);
    return()=>clearTimeout(timer);
  },[state,hydratedFromServer,pilotMode]);

  const restoreWorkspaceBackup=async(id:string)=>{
    if(participant||pilotMode)throw Error('Keine Wiederherstellung des gemeinsamen Serverstands in isolierten Pilotsitzungen.');
    if(restoring.current||blocked.current||!hydratedFromServer||syncStatus!=='SAVED_LOCAL'||savedState.current!==JSON.stringify(state)||!revision.current)throw Error('Zuerst aktuelle Änderungen speichern oder als JSON sichern.');
    if(!window.confirm('Gesamten Workspace aus dieser Sicherung wiederherstellen? Der aktuelle Serverstand wird vorher gesichert.'))return;
    restoring.current=true;blocked.current=true;++generation.current;
    setSyncStatus('SAVING');
    try{
      await queue.current;
      const response=await fetch('/api/workspace/restore',{method:'POST',headers:{'Content-Type':'application/json','X-Workspace-Revision':revision.current!},body:JSON.stringify({id,confirm:true})});
      if(!response.ok)throw Error('Wiederherstellung abgelehnt: '+response.status);
      const result=await response.json();
      const reload=await fetch('/api/workspace',{cache:'no-store'});
      const data=await reload.json();
      if(!reload.ok||!data.exists||data.revision!==result.revision||!Array.isArray(data.state?.projects))throw Error('Wiederhergestellter Stand konnte nicht bestätigt werden.');
      revision.current=data.revision;
      savedState.current=JSON.stringify(data.state);
      try{localStorage.setItem(LOCAL_STORAGE_KEY,savedState.current!);}catch{}
      setState(data.state);
      blocked.current=false;setSyncStatus('SAVED_LOCAL');setSyncMessage('');
    }catch(error){setSyncStatus('ERROR');setSyncMessage('Wiederherstellung nicht bestätigt. Lokalen Entwurf sichern und Seite neu laden.');throw error;}
    finally{restoring.current=false;}
  };

  const activeProject = useMemo(
    () => state.projects.find((p) => p.id === state.activeProjectId) ?? state.projects[0],
    [state.projects, state.activeProjectId]
  );

  const {building:activeBuilding,component:activeComponent}=useMemo(
    ()=>resolveBuildingSelection(activeProject,state.activeBuildingId,state.activeComponentId),
    [activeProject,state.activeBuildingId,state.activeComponentId]
  );

  const createAudit = useCallback(
    (prev: WorkspaceState, ev: Omit<AuditEvent, 'id' | 'timestamp'>): AuditEvent[] => {
      const entry: AuditEvent = {
        ...ev,
        id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
      };
      return [entry, ...prev.auditEvents].slice(0, 250);
    },
    []
  );

  const logAudit = useCallback(
    (event: Omit<AuditEvent, 'id' | 'timestamp'>) => {
      setState((prev) => ({
        ...prev,
        auditEvents: createAudit(prev, event),
      }));
    },
    [createAudit]
  );

  const selectContext = useCallback((projectId: string, buildingId?: string, componentId?: string) => {
    setState((prev) => {
      const proj = prev.projects.find((p) => p.id === projectId);
      if(!proj)return prev;
      const selected=resolveBuildingSelection(proj,buildingId,componentId);
      const nextBldgId=selected.building?.id??'';
      const nextCompId=selected.component?.id??'';
      return {
        ...prev,
        activeProjectId: projectId,
        activeBuildingId: nextBldgId,
        activeComponentId: nextCompId,
      };
    });
  }, []);

  const createProject = useCallback(
    (input: {
      name: string;
      description: string;
      isDemo?: boolean;
      street?: string;
      city?: string;
      postalCode?: string;
      constructionYear?: number | null;
    }) => {
      const now = new Date().toISOString();
      const projId = `proj-${Date.now()}`;
      const bldgId = `bldg-${Date.now()}`;
      const newProject: Project = {
        id: projId,
        name: input.name.trim(),
        description: input.description.trim(),
        isDemo: Boolean(input.isDemo),
        status: 'PREPARATION',
        organizationId: state.currentUser.organizationId,
        ownerName: state.currentUser.name,
        createdAt: now,
        updatedAt: now,
        mcdaWeights: {
          technicalSuitability: 30,
          economicViability: 25,
          environmentalImpact: 20,
          resourcePotential: 15,
          timeEffort: 5,
          dataQuality: 5,
        },
        buildings: [
          {
            id: bldgId,
            projectId: projId,
            name: `${input.city || 'Neues'} Bestandsgebäude`,
            location: {
              street: input.street ?? '',
              houseNumber: '',
              postalCode: input.postalCode ?? '',
              city: input.city ?? '',
              stateRegion: 'Nordrhein-Westfalen',
              country: 'Deutschland',
              latitude: null,
              longitude: null,
              geocodingStatus: 'UNAVAILABLE',
            },
            geometry: {
              footprintAreaM2: null,
              buildingHeightM: null,
              floorsCount: null,
              roofShape: null,
              grossFloorAreaM2: null,
              status: 'UNKNOWN',
            },
            profile: {
              id: `prof-${Date.now()}`,
              buildingId: bldgId,
              constructionYear: input.constructionYear ?? null,
              constructionYearUnknown: input.constructionYear == null,
              buildingAgeClass: input.constructionYear ? `Baujahr ${input.constructionYear}` : 'Unbekannt',
              buildingType: 'Bestandsgebäude',
              buildingUsage: 'Unbekannt',
              knownConstructionType: {
                id: `obs-${Date.now()}`,
                fieldPath: 'profile.knownConstructionType',
                value: null,
                status: 'UNKNOWN',
                history: [],
              },
              typicalAgeMaterials: [],
              potentialEnergyWeaknesses: [],
              potentialPollutantHints: [],
              renovationDataGaps: ['Gebäudeanalyse in Building Intelligence noch nicht durchgeführt'],
            },
            zones: [],
            climateRisks: [],
            environmentalRisks: [],
          },
        ],
        components: [],
        documents: [],
        scenarios: [],
        inspectionTasks: [],
        decisions: [],
      };

      setState((prev) => ({
        ...prev,
        projects: [newProject, ...prev.projects],
        activeProjectId: projId,
        activeBuildingId: bldgId,
        activeComponentId: '',
        auditEvents: createAudit(prev, {
          projectId: projId,
          entityType: 'PROJECT',
          entityId: projId,
          action: 'PROJECT_CREATED',
          actor: prev.currentUser.name,
          role: prev.currentUser.role,
          details: `Projekt „${newProject.name}“ angelegt.`,
        }),
      }));
    },
    [createAudit, state.currentUser]
  );

  const updateProject = useCallback(
    (projectId: string, patch: Partial<Project>, auditDetails?: string) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === projectId ? { ...p, ...patch, updatedAt: now } : p
        ),
        auditEvents: auditDetails
          ? createAudit(prev, {
              projectId,
              entityType: 'PROJECT',
              entityId: projectId,
              action: 'PROJECT_UPDATED',
              actor: prev.currentUser.name,
              role: prev.currentUser.role,
              details: auditDetails,
            })
          : prev.auditEvents,
      }));
    },
    [createAudit]
  );

  const archiveProject = useCallback(
    (projectId: string) => {
      updateProject(projectId, { status: 'ARCHIVED' }, 'Projekt archiviert.');
    },
    [updateProject]
  );

  const updateBuilding = useCallback(
    (projectId: string, buildingId: string, patch: Partial<Building>, auditDetails?: string) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === projectId
            ? {
                ...p,
                updatedAt: now,
                buildings: p.buildings.map((b) => (b.id === buildingId ? { ...b, ...patch } : b)),
              }
            : p
        ),
        auditEvents: auditDetails
          ? createAudit(prev, {
              projectId,
              entityType: 'BUILDING',
              entityId: buildingId,
              action: 'BUILDING_UPDATED',
              actor: prev.currentUser.name,
              role: prev.currentUser.role,
              details: auditDetails,
            })
          : prev.auditEvents,
      }));
    },
    [createAudit]
  );

  const addComponent = useCallback(
    (projectId: string, component: Component) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === projectId
            ? {
                ...p,
                updatedAt: now,
                components: [component, ...p.components],
              }
            : p
        ),
        activeProjectId: projectId,
        activeBuildingId: component.buildingId,
        activeComponentId: component.id,
        auditEvents: createAudit(prev, {
          projectId,
          entityType: 'COMPONENT',
          entityId: component.id,
          action: 'COMPONENT_CREATED',
          actor: prev.currentUser.name,
          role: prev.currentUser.role,
          details: `Bauteil „${component.name}“ im Product Twin angelegt.`,
        }),
      }));
    },
    [createAudit]
  );

  const updateComponent = useCallback(
    (projectId: string, componentId: string, patch: Partial<Component>, auditDetails?: string) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === projectId
            ? {
                ...p,
                updatedAt: now,
                components: p.components.map((c) =>
                  c.id === componentId
                    ? { ...c, ...patch, version: c.version + 1, updatedAt: now }
                    : c
                ),
              }
            : p
        ),
        auditEvents: auditDetails
          ? createAudit(prev, {
              projectId,
              entityType: 'COMPONENT',
              entityId: componentId,
              action: 'COMPONENT_UPDATED',
              actor: prev.currentUser.name,
              role: prev.currentUser.role,
              details: auditDetails,
            })
          : prev.auditEvents,
      }));
    },
    [createAudit]
  );

  const addDocument = useCallback(
    (projectId: string, doc: DocumentRecord) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === projectId
            ? { ...p, updatedAt: now, documents: [doc, ...p.documents] }
            : p
        ),
        auditEvents: createAudit(prev, {
          projectId,
          entityType: 'DOCUMENT',
          entityId: doc.id,
          action: 'DOCUMENT_ADDED',
          actor: prev.currentUser.name,
          role: prev.currentUser.role,
          details: `Dokument „${doc.fileName}“ erfasst (${doc.status}).`,
        }),
      }));
    },
    [createAudit]
  );

  const upsertScenario = useCallback(
    (projectId: string, scenario: Scenario, auditDetails?: string) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => {
          if (p.id !== projectId) return p;
          const exists = p.scenarios.some((s) => s.id === scenario.id);
          return {
            ...p,
            updatedAt: now,
            scenarios: exists
              ? p.scenarios.map((s) => (s.id === scenario.id ? { ...scenario, updatedAt: now } : s))
              : [...p.scenarios, { ...scenario, updatedAt: now }],
          };
        }),
        auditEvents: auditDetails
          ? createAudit(prev, {
              projectId,
              entityType: 'SCENARIO',
              entityId: scenario.id,
              action: 'SCENARIO_UPDATED',
              actor: prev.currentUser.name,
              role: prev.currentUser.role,
              details: auditDetails,
            })
          : prev.auditEvents,
      }));
    },
    [createAudit]
  );

  const duplicateScenario = useCallback(
    (projectId: string, scenarioId: string) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const proj = prev.projects.find((p) => p.id === projectId);
        const orig = proj?.scenarios.find((s) => s.id === scenarioId);
        if (!orig) return prev;
        const copy: Scenario = {
          ...JSON.parse(JSON.stringify(orig)),
          id: `scen-${Date.now()}`,
          name: `${orig.name} (Kopie)`,
          createdAt: now,
          updatedAt: now,
        };
        return {
          ...prev,
          projects: prev.projects.map((p) =>
            p.id === projectId ? { ...p, updatedAt: now, scenarios: [...p.scenarios, copy] } : p
          ),
          auditEvents: createAudit(prev, {
            projectId,
            entityType: 'SCENARIO',
            entityId: copy.id,
            action: 'SCENARIO_DUPLICATED',
            actor: prev.currentUser.name,
            role: prev.currentUser.role,
            details: `Szenario „${orig.name}“ dupliziert.`,
          }),
        };
      });
    },
    [createAudit]
  );

  const updateMcdaWeights = useCallback((projectId: string, weights: McdaWeights) => {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === projectId ? { ...p, mcdaWeights: weights } : p)),
    }));
  }, []);

  const addInspectionTask = useCallback(
    (projectId: string, task: InspectionTask) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === projectId ? { ...p, inspectionTasks: [task, ...p.inspectionTasks] } : p
        ),
        auditEvents: createAudit(prev, {
          projectId,
          entityType: 'PROJECT',
          entityId: task.id,
          action: 'TASK_CREATED',
          actor: prev.currentUser.name,
          role: prev.currentUser.role,
          details: `Prüfaufgabe „${task.title}“ erstellt.`,
        }),
      }));
    },
    [createAudit]
  );

  const updateInspectionTask = useCallback(
    (projectId: string, taskId: string, patch: Partial<InspectionTask>) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === projectId
            ? {
                ...p,
                inspectionTasks: p.inspectionTasks.map((t) =>
                  t.id === taskId ? { ...t, ...patch } : t
                ),
              }
            : p
        ),
      }));
    },
    []
  );

  const addDecisionSnapshot = useCallback(
    (projectId: string, snapshot: DecisionSnapshot) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === projectId
            ? {
                ...p,
                status: snapshot.approval.decisionStatus === 'APPROVED' ? 'DECIDED' : p.status,
                decisions: [snapshot, ...p.decisions],
              }
            : p
        ),
        auditEvents: createAudit(prev, {
          projectId,
          entityType: 'DECISION',
          entityId: snapshot.id,
          action: 'DECISION_SNAPSHOT_SAVED',
          actor: prev.currentUser.name,
          role: prev.currentUser.role,
          details: `Entscheidungs-Snapshot v${snapshot.version} (${snapshot.humanDecisionStrategy}) gespeichert.`,
        }),
      }));
    },
    [createAudit]
  );

  const updateDecisionApproval = useCallback(
    (
      projectId: string,
      snapshotId: string,
      status: DecisionSnapshot['approval']['decisionStatus'],
      comment: string
    ) => {
      const now = new Date().toISOString();
      if(!comment.trim())return;
      setState((prev) => {
        const project=prev.projects.find(p=>p.id===projectId);
        if(!project||!project.isDemo||!project.decisions.some(d=>d.id===snapshotId&&d.projectId===projectId))return prev;
        return ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === projectId
            ? {
                ...p,
                status: p.status,
                decisions: p.decisions.map((d) =>
                  d.id === snapshotId
                    ? {
                        ...d,
                        approval: {
                          ...d.approval,
                          decisionStatus: status,
                          approverName: prev.currentUser.name,
                          role: prev.currentUser.role,
                          timestamp: now,
                          comment,
                        },
                        subsequentChanges: [
                          ...d.subsequentChanges,
                          {
                            timestamp: now,
                            author: prev.currentUser.name,
                            changeNote: `Freigabestatus auf ${status} gesetzt: ${comment}`,
                          },
                        ],
                      }
                    : d
                ),
              }
            : p
        ),
        auditEvents: createAudit(prev, {
          projectId,
          entityType: 'DECISION',
          entityId: snapshotId,
          action: `DECISION_${status}`,
          actor: prev.currentUser.name,
          role: prev.currentUser.role,
          details: `Freigabe auf ${status} aktualisiert (${comment}).`,
        }),
      });});
    },
    [createAudit]
  );

  const addReportArtifact = useCallback((report: ReportArtifact) => {
    setState((prev) => ({
      ...prev,
      reports: [report, ...prev.reports],
    }));
  }, []);

  const setUserRole = useCallback((role: UserRole) => {
    setState((prev) => ({
      ...prev,
      currentUser: { ...prev.currentUser, role },
    }));
  }, []);

  const resetPilotCase=async(caseId:'X'|'Y')=>{
    if(participant||!pilotMode||!hydratedFromServer||pilotResetting)return;
    if(!window.confirm('Nur diese Testsitzung mit Fall '+caseId+' neu starten? Andere Teilnehmer und gespeicherte Messprotokolle bleiben unverändert.'))return;
    setPilotResetting(true);
    try{
      const next=createPilotSeed(caseId);
      sessionStorage.setItem(PILOT_TAB_KEY,JSON.stringify(next));
      setState(next);
      setSyncStatus('SAVED_LOCAL');
      setSyncMessage('');
      window.location.reload();
    }catch{setSyncStatus('ERROR');setSyncMessage('Lokaler Neustart nicht bestätigt. Entwurf sichern.');}
    finally{setPilotResetting(false);}
  };
  const resetDemoWorkspace = useCallback(() => {
    if(pilotMode)return;
    if(!window.confirm('Workspace durch DEMO-Daten ersetzen? Bitte vorher eine Sicherung exportieren.'))return;
    setState(createDemoSeed());
  }, [pilotMode]);

  const value: WorkspaceContextValue = {
    state,
    language,
    setLanguage,
    activeNav,
    setActiveNav,
    participantDiscoveryReady,
    setParticipantDiscoveryReady,
    copilotOpen,
    setCopilotOpen,
    activeProject,
    activeBuilding,
    activeComponent,
    selectContext,
    createProject,
    updateProject,
    archiveProject,
    updateBuilding,
    addComponent,
    updateComponent,
    addDocument,
    upsertScenario,
    duplicateScenario,
    updateMcdaWeights,
    addInspectionTask,
    updateInspectionTask,
    addDecisionSnapshot,
    updateDecisionApproval,
    addReportArtifact,
    setUserRole,
    resetDemoWorkspace,
    logAudit,
    syncStatus,
    restoreWorkspaceBackup,
  };

  return <WorkspaceContext.Provider value={value}>{participant&&<div className="p-3 border-b bg-[#F7F5EF] text-[#063D2F] text-sm"><strong>IHK Rescue Challenge · Eigene Testsitzung</strong> · Nur synthetische Daten · Änderungen bleiben im Tab; Neuladen startet den Test neu.</div>}{pilotMode&&!participant&&<div className="flex flex-wrap items-center gap-3 p-3 border-b bg-[#F7F5EF] text-[#063D2F]"><strong>Geschützter IHK-Pilot · Nur synthetische Daten</strong><span>Eigene Testsitzung pro Tab · lokal gespeichert · keine vertraulichen Daten eingeben.</span><button type="button" className="border rounded px-3 py-1" disabled={pilotResetting||syncStatus!=='SAVED_LOCAL'} onClick={()=>void resetPilotCase('X')}>Fall X neu starten</button><button type="button" className="border rounded px-3 py-1" disabled={pilotResetting||syncStatus!=='SAVED_LOCAL'} onClick={()=>void resetPilotCase('Y')}>Fall Y neu starten</button></div>}{syncMessage&&<div role="alert" className="p-3 bg-[#F7F5EF] text-[#9A5B13] border-b">{syncMessage} <button type="button" className="underline" onClick={()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='ResourceLoop-Konfliktentwurf.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}}>Entwurf sichern (JSON)</button></div>}{!participant&&!hydratedFromServer?<div role="status" className="p-8 text-sm">Testsitzung wird geladen …</div>:children}{restoring.current&&<div className="fixed inset-0 z-[9999] bg-white/80 flex items-center justify-center" role="status">Workspace wird wiederhergestellt…</div>}</WorkspaceContext.Provider>;
};

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}
