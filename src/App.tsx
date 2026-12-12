import {isParticipantMode,participantNav} from './lib/participantMode';
import { LocationSurpriseSetup, LocationSurpriseLanding, hasLocationInvitation } from './modules/LocationSurprise';
import React from 'react';
import { GeoPhotoSetup, GeoPhotoRoom, hasGeoPhotoRoom } from './modules/GeoPhotoRoom';
import {ValidationDashboard} from './modules/ValidationDashboard';
import { CircularMissionFrame } from './modules/CircularMissionFrame';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext';
import { AppShell } from './components/layout/AppShell';
import { AiCopilotDrawer } from './components/copilot/AiCopilotDrawer';
import { DashboardView } from './modules/DashboardView';
import { ProjectsView } from './modules/ProjectsView';
import { BuildingIntelligenceView } from './modules/BuildingIntelligenceView';
import { SmartScannerView } from './modules/SmartScannerView';
import { ProductTwinView } from './modules/ProductTwinView';
import { MaterialIntelligenceView } from './modules/MaterialIntelligenceView';
import { DecisionCompassView } from './modules/DecisionCompassView';
import { ScenarioComparisonView } from './modules/ScenarioComparisonView';
import { DecisionMemoryView } from './modules/DecisionMemoryView';
import { DataTrustCenterView } from './modules/DataTrustCenterView';
import { ReportsView } from './modules/ReportsView';
import { SettingsView } from './modules/SettingsView';

const ActiveModuleRouter: React.FC = () => {
  const { activeNav } = useWorkspace();

  if(isParticipantMode()&&!participantNav.has(activeNav))return <DashboardView />;
  switch (activeNav) {
    case 'dashboard':
      return <DashboardView />;
    case 'projects':
      return <ProjectsView />;
    case 'building_intelligence':
      return <BuildingIntelligenceView />;
    case 'smart_scanner':
      return <SmartScannerView />;
    case 'product_twin':
      return <ProductTwinView />;
    case 'material_intelligence':
      return <MaterialIntelligenceView />;
    case 'decision_compass':
      return <DecisionCompassView />;
    case 'scenario_comparison':
      return <ScenarioComparisonView />;
    case 'decision_memory':
      return <DecisionMemoryView />;
    case 'data_trust':
      return <DataTrustCenterView />;
    case 'reports':
      return <ReportsView />;
    case 'settings':
      return <SettingsView />;
    default:
      return <DashboardView />;
  }
};

export default function App() {
  if (!isParticipantMode() && window.location.hash === '#geophoto-setup') return <GeoPhotoSetup />;
  if (!isParticipantMode() && hasGeoPhotoRoom()) return <GeoPhotoRoom />;
  if (!isParticipantMode() && window.location.pathname === '/validation') return <ValidationDashboard />;
  if (!isParticipantMode() && window.location.hash === '#location-setup') return <LocationSurpriseSetup />;
  if (!isParticipantMode() && hasLocationInvitation()) return <LocationSurpriseLanding />;
  return (
    <WorkspaceProvider>
      <AppShell>
        <CircularMissionFrame><ActiveModuleRouter /></CircularMissionFrame>
      </AppShell>
      {!isParticipantMode() && <AiCopilotDrawer />}
    </WorkspaceProvider>
  );
}
