import { useCallback } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  useNodesState,
  useEdgesState,
  MarkerType,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

const initialNodes = [
  // Financial Intermediary (To be filtered out logically, but shown in the raw/gnn view)
  {
    id: 'dex1',
    position: { x: 400, y: 300 },
    data: { label: 'Uniswap V3 Router\n(Financial Intermediary)' },
    style: {
      background: '#F9F9F7',
      color: '#5D5D55',
      border: '2px solid #DAD7CD',
      borderRadius: '8px',
      fontWeight: 'bold',
      width: 180,
      textAlign: 'center' as const,
    },
  },
  
  // Normal Retailers (Low Risk)
  {
    id: 'n1',
    position: { x: 100, y: 150 },
    data: { label: 'Retailer A\n(Score: 12)' },
    style: { background: '#E9EDC9', color: '#132A13', border: '2px solid #A3B18A', borderRadius: '100px', width: 120, textAlign: 'center' as const },
  },
  {
    id: 'n2',
    position: { x: 150, y: 450 },
    data: { label: 'Retailer B\n(Score: 24)' },
    style: { background: '#E9EDC9', color: '#132A13', border: '2px solid #A3B18A', borderRadius: '100px', width: 120, textAlign: 'center' as const },
  },
  {
    id: 'n3',
    position: { x: 700, y: 200 },
    data: { label: 'Retailer C\n(Score: 8)' },
    style: { background: '#E9EDC9', color: '#132A13', border: '2px solid #A3B18A', borderRadius: '100px', width: 120, textAlign: 'center' as const },
  },

  // High Risk Ring (Wash Trading / Smurfing Pattern)
  {
    id: 'h1',
    position: { x: 650, y: 400 },
    data: { label: '0x7a2...3f1c\n(Score: 94)' },
    style: { background: '#9b2226', color: '#fff', border: 'none', borderRadius: '100px', width: 130, textAlign: 'center' as const, boxShadow: '0 0 15px rgba(155, 34, 38, 0.4)' },
  },
  {
    id: 'h2',
    position: { x: 800, y: 500 },
    data: { label: '0x1bc...99ea\n(Score: 88)' },
    style: { background: '#9b2226', color: '#fff', border: 'none', borderRadius: '100px', width: 130, textAlign: 'center' as const },
  },
  {
    id: 'h3',
    position: { x: 550, y: 550 },
    data: { label: '0x9ef...22bd\n(Score: 85)' },
    style: { background: '#9b2226', color: '#fff', border: 'none', borderRadius: '100px', width: 130, textAlign: 'center' as const },
  },
];

const initialEdges = [
  // Normal trades with Intermediary
  { id: 'e-n1-dex', source: 'n1', target: 'dex1', animated: true, style: { stroke: '#A3B18A' } },
  { id: 'e-n2-dex', source: 'n2', target: 'dex1', animated: true, style: { stroke: '#A3B18A' } },
  { id: 'e-n3-dex', source: 'n3', target: 'dex1', animated: true, style: { stroke: '#A3B18A' } },
  
  // High Risk interactions with Intermediary
  { id: 'e-h1-dex', source: 'h1', target: 'dex1', style: { stroke: '#DAD7CD' } },
  { id: 'e-h3-dex', source: 'h3', target: 'dex1', style: { stroke: '#DAD7CD' } },

  // Suspicious Peer-to-Peer Ring (The feature the GNN detects)
  { 
    id: 'e-h1-h2', 
    source: 'h1', 
    target: 'h2', 
    animated: true,
    style: { stroke: '#9b2226', strokeWidth: 2 },
    markerEnd: { type: MarkerType.ArrowClosed, color: '#9b2226' }
  },
  { 
    id: 'e-h2-h3', 
    source: 'h2', 
    target: 'h3', 
    animated: true,
    style: { stroke: '#9b2226', strokeWidth: 2 },
    markerEnd: { type: MarkerType.ArrowClosed, color: '#9b2226' }
  },
  { 
    id: 'e-h3-h1', 
    source: 'h3', 
    target: 'h1', 
    animated: true,
    style: { stroke: '#9b2226', strokeWidth: 2 },
    markerEnd: { type: MarkerType.ArrowClosed, color: '#9b2226' }
  },
];

export function NetworkGraph() {
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  return (
    <div className="w-full h-full min-h-[500px]">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        fitView
        attributionPosition="bottom-right"
      >
        <Background color="#DAD7CD" gap={16} />
        <Controls showInteractive={false} className="bg-white border-[#DAD7CD] shadow-sm" />
      </ReactFlow>
    </div>
  );
}
