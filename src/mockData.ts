export const amlScoreDistribution = [
  { scoreRange: "0-10", count: 1200 },
  { scoreRange: "10-20", count: 800 },
  { scoreRange: "20-30", count: 500 },
  { scoreRange: "30-40", count: 320 },
  { scoreRange: "40-50", count: 210 },
  { scoreRange: "50-60", count: 150 },
  { scoreRange: "60-70", count: 85 },
  { scoreRange: "70-80", count: 42 },
  { scoreRange: "80-90", count: 18 },
  { scoreRange: "90-100", count: 7 },
];

export const flaggedRetailers = [
  { id: "0x7a2...3f1c", type: "Retailer", score: 94, risk: "Critical", txVolume: "$1.2M", connections: 45 },
  { id: "0x1bc...99ea", type: "Retailer", score: 88, risk: "High", txVolume: "$850K", connections: 32 },
  { id: "0x9ef...22bd", type: "Retailer", score: 85, risk: "High", txVolume: "$640K", connections: 28 },
  { id: "0x34d...11ac", type: "Retailer", score: 81, risk: "High", txVolume: "$410K", connections: 19 },
  { id: "0x5ab...ccdf", type: "Retailer", score: 78, risk: "Medium-High", txVolume: "$290K", connections: 14 },
];

export const financialIntermediates = [
  { id: "0x00...0001", type: "Exchange/Bridge", volume: "$1.4B", txCount: "1.2M" },
  { id: "0x00...0002", type: "Smart Contract Router", volume: "$850M", txCount: "800K" },
  { id: "0x00...00aa", type: "DEX Pool", volume: "$320M", txCount: "150K" },
];

export const roleDistribution = [
  { role: "settlement_like", count: 8, description: "Finalizes transaction transfers" },
  { role: "custody_like", count: 2, description: "Safeguards digital assets" },
  { role: "clearing_like", count: 4, description: "Validates and matches trades" },
  { role: "distributor_like", count: 6, description: "Routes funds to multiple wallets" },
  { role: "router_like", count: 7, description: "Smart contract DEX routers" },
  { role: "bridge_like", count: 1, description: "Cross-chain asset bridges" },
];

export const knownAgents: Record<string, { role: string; confidence: string; volume: string }> = {
  "0x1234567890abcdef1234567890abcdef12345678": { role: "custody_like", confidence: "98.5%", volume: "$45.2M" },
  "0xabcdef1234567890abcdef1234567890abcdef12": { role: "router_like", confidence: "94.2%", volume: "$1.4B" },
  "0x9999999999999999999999999999999999999999": { role: "settlement_like", confidence: "91.0%", volume: "$320M" },
  "0x0000000000000000000000000000000000000000": { role: "bridge_like", confidence: "99.9%", volume: "$2.1B" },
};
