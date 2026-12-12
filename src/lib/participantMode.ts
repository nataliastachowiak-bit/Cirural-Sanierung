export const isParticipantMode=()=>window.location.pathname==='/participant';
export const participantCase=():'X'|'Y'=>new URLSearchParams(window.location.search).get('case')==='Y'?'Y':'X';
export const participantNav=new Set(['dashboard','product_twin','scenario_comparison','decision_compass']);
export const participantHome=()=>window.location.pathname+window.location.search;
