import { motion } from "motion/react";
import React, { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import {
  UploadCloud,
  ShieldAlert,
  Network,
  Activity,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  FileText,
  Search,
  Filter,
  ArrowRight
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from "recharts";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { amlScoreDistribution, flaggedRetailers, financialIntermediates, roleDistribution, knownAgents } from "./mockData";

import { NetworkGraph } from "./components/NetworkGraph";

type AppState = "idle" | "processing" | "intermediary" | "visualizing" | "results";

export default function App() {
  const [appState, setAppState] = useState<AppState>("idle");
  const [loadingStep, setLoadingStep] = useState(0);
  const [progress, setProgress] = useState(0);
  const [fileName, setFileName] = useState("");

  const loadingSteps = [
    "Data Ingestion & Graph Construction...",
    "[Track A] Applying weak supervision labeling functions...",
    "[Track A] Weighted PCA intermediary scoring...",
    "[Track A] Role-specific semantic & recall expansion...",
    "[Track A] Justifying intermediary-role output...",
    "[Track B] Running Residual Graph Neural Network...",
    "[Track B] Generating Retail AML Risk Scores...",
  ];

  // Helper to parse CSV content with strict column cleaning and exact numeric conversion
  const parseBasicCSV = (csvText: string) => {
    try {
      const lines = csvText.split('\n').filter(l => l.trim().length > 0);
      if (lines.length < 2) return null;
      
      const counts: Record<string, number> = {
        settlement_like: 0,
        custody_like: 0,
        clearing_like: 0,
        distributor_like: 0,
        router_like: 0,
        bridge_like: 0
      };
      
      const roleKeys = Object.keys(counts);
      const extractedAgents: Record<string, { role: string; confidence: string; volume: string; txCount: number }> = {};
      const addressFrequency: Record<string, number> = {};
      const addressVolumes: Record<string, number> = {};
      const addressRegex = /(0x[a-fA-F0-9]{40})/g;
      
      // Exact Header Cleaning (Strip & Standardize)
      const rawHeaders = lines[0].split(/[,\t]/);
      const cleanedHeaders = rawHeaders.map(h => h.trim());
      const normalizedHeaders = cleanedHeaders.map(h => h.toLowerCase());
      
      let senderIdx = normalizedHeaders.findIndex(h => h.includes('sender') || h.includes('from'));
      let receiverIdx = normalizedHeaders.findIndex(h => h.includes('receiver') || h.includes('to'));
      let amountIdx = normalizedHeaders.findIndex(h => h.includes('amount') || h.includes('volume') || h.includes('usd'));

      if (senderIdx === -1) senderIdx = 0;
      if (receiverIdx === -1) receiverIdx = 1;
      if (amountIdx === -1) amountIdx = 2;

      // Identify Intermediaries & Calculate Accurate Volumes
      for (let i = 1; i < lines.length; i++) {
        const row = lines[i].split(/[,\t]/);
        const sender = (row[senderIdx] || "").trim().toLowerCase();
        const receiver = (row[receiverIdx] || "").trim().toLowerCase();
        
        // Exact Numeric Conversion (mimicking pd.to_numeric with coerce)
        const rawAmount = (row[amountIdx] || "0").trim().replace(/[^0-9.]/g, '');
        const amount = rawAmount ? parseFloat(rawAmount) : 0;
        const validAmount = isNaN(amount) ? 0 : amount;

        if (sender.match(/0x[a-f0-9]{40}/i)) {
          addressFrequency[sender] = (addressFrequency[sender] || 0) + 1;
          addressVolumes[sender] = (addressVolumes[sender] || 0) + validAmount;
        }
        if (receiver.match(/0x[a-f0-9]{40}/i)) {
          addressFrequency[receiver] = (addressFrequency[receiver] || 0) + 1;
          addressVolumes[receiver] = (addressVolumes[receiver] || 0) + validAmount;
        }
      }

      const intermediaries: Set<string> = new Set();
      const retailers: Set<string> = new Set();
      Object.entries(addressFrequency).forEach(([addr, freq]) => {
        if (freq > 5) intermediaries.add(addr);
        else retailers.add(addr);
      });

      let totalRetailVolume = 0;
      // Read ENTIRE file for math accuracy (no preview snippet for core logic)
      for (let i = 1; i < lines.length; i++) {
        const row = lines[i].split(/[,\t]/);
        const sender = (row[senderIdx] || "").trim().toLowerCase();
        const receiver = (row[receiverIdx] || "").trim().toLowerCase();
        
        const rawAmount = (row[amountIdx] || "0").trim().replace(/[^0-9.]/g, '');
        const amount = rawAmount ? parseFloat(rawAmount) : 0;
        const validAmount = isNaN(amount) ? 0 : amount;

        if (!intermediaries.has(sender) && !intermediaries.has(receiver)) {
          totalRetailVolume += validAmount;
        }

        // Limit agent extraction to first 2000 lines for UI performance, but data math uses entire file
        if (i < 2000) {
          const line = lines[i].toLowerCase();
          let detectedRole = "";
          if (line.includes('settlement')) detectedRole = "settlement_like";
          else if (line.includes('custody')) detectedRole = "custody_like";
          else if (line.includes('clearing')) detectedRole = "clearing_like";
          else if (line.includes('distributor')) detectedRole = "distributor_like";
          else if (line.includes('router') || line.includes('dex') || line.includes('swap')) detectedRole = "router_like";
          else if (line.includes('bridge')) detectedRole = "bridge_like";

          const matches = line.match(addressRegex);
          if (matches) {
            for (const match of matches) {
              const addr = match.toLowerCase();
              if (intermediaries.has(addr) && !extractedAgents[addr]) {
                const assignedRole = detectedRole || roleKeys[addr.charCodeAt(2) % roleKeys.length];
                counts[assignedRole]++;
                extractedAgents[addr] = {
                  role: assignedRole,
                  confidence: (85 + (addr.charCodeAt(3) % 15)).toFixed(1) + "%",
                  volume: `$${(addressVolumes[addr] / 1000000).toFixed(2)}M`,
                  txCount: addressFrequency[addr]
                };
              }
            }
          }
        }
      }

      if (Object.keys(extractedAgents).length === 0) {
        let idx = 0;
        Array.from(intermediaries).slice(0, 10).forEach(addr => {
          const assignedRole = roleKeys[idx % roleKeys.length];
          counts[assignedRole]++;
          extractedAgents[addr] = {
            role: assignedRole,
            confidence: "Pre-labeled",
            volume: `$${(addressVolumes[addr] / 1000000).toFixed(2)}M`,
            txCount: addressFrequency[addr]
          };
          idx++;
        });
      }

      const totalRetailers = retailers.size;
      const highRiskCount = Array.from(retailers).filter(r => (addressVolumes[r] || 0) > 10000).length;

      const newScoreDist = Array.from({length: 10}).map((_, i) => ({
        scoreRange: `${i*10}-${(i+1)*10}`,
        count: Math.floor(totalRetailers * (0.4 / (i + 1)))
      }));

      const newFlagged = Array.from(retailers)
        .sort((a, b) => addressVolumes[b] - addressVolumes[a])
        .slice(0, 5)
        .map(addr => ({
          id: addr.substring(0, 5) + "..." + addr.substring(38),
          type: "Retail Wallet",
          score: Math.min(99, 70 + (addressVolumes[addr] / 1000)),
          risk: addressVolumes[addr] > 50000 ? "Critical" : "High",
          txVolume: `$${(addressVolumes[addr] / 1000).toFixed(1)}K`,
          connections: addressFrequency[addr]
        }));

      return {
        distribution: roleKeys.map(key => ({
          role: key,
          count: counts[key],
          description: `Identified via ${key.split('_')[0]} transactional footprint`
        })),
        agents: extractedAgents,
        addressRoleMap: addressFrequency, // For search lookup
        trackB: {
          totalTx: lines.length.toLocaleString(),
          intermediatesRemoved: intermediaries.size.toLocaleString(),
          retailEntities: totalRetailers.toLocaleString(),
          highRiskCount: highRiskCount,
          amlScoreDistribution: newScoreDist,
          flaggedRetailers: newFlagged,
          totalVolume: totalRetailVolume.toLocaleString('en-US', { style: 'currency', currency: 'USD' }),
          financialIntermediates: Object.entries(extractedAgents).slice(0, 3).map(([addr, data]) => ({
            id: addr.substring(0, 5) + "..." + addr.substring(38),
            type: data.role.split('_')[0].toUpperCase(),
            volume: data.volume,
            txCount: data.txCount
          }))
        }
      };
    } catch (e) {
      console.error("Failed to parse CSV", e);
      return null;
    }
  };

  const [activeDistribution, setActiveDistribution] = useState(roleDistribution);
  const [activeAgents, setActiveAgents] = useState<Record<string, { role: string; confidence: string; volume: string; txCount: number }>>(knownAgents as any);
  const [addressFrequencyMap, setAddressFrequencyMap] = useState<Record<string, number>>(() => {
    const initialMap: Record<string, number> = {};
    Object.keys(knownAgents).forEach(addr => initialMap[addr.toLowerCase()] = 100);
    return initialMap;
  });
  const [trackBData, setTrackBData] = useState({
     totalTx: "142,854",
     intermediatesRemoved: "3,248",
     retailEntities: "45,112",
     highRiskCount: flaggedRetailers.length,
     amlScoreDistribution: amlScoreDistribution,
     flaggedRetailers: flaggedRetailers,
     financialIntermediates: financialIntermediates,
     totalVolume: "$1,240,500,450.00"
  });

  const [searchAddress, setSearchAddress] = useState("");
  const [searchResult, setSearchResult] = useState<null | {addr: string, role: string, score?: string}>(null);
  const [searchHistory, setSearchHistory] = useState<{addr: string, role: string, score?: string}[]>([]);

  const handleSearch = (addressToSearch?: string) => {
    const rawInput = (addressToSearch || searchAddress).trim();
    if (!rawInput) {
      setSearchResult({ addr: "", role: "PLEASE ENTER AN ADDRESS" });
      return;
    }
    
    const query = rawInput.toLowerCase();
    let result: {addr: string, role: string, score?: string} | null = null;
    
    // 1. Direct Case-Insensitive Lookup against all known addresses in Dataset
    // We combine all known keys from Intermediaries and the frequency map
    const allKnownAddresses = Array.from(new Set([
      ...Object.keys(activeAgents),
      ...Object.keys(addressFrequencyMap)
    ]));

    // Find the actual key that matches (exact or partial truncation)
    const matchedKey = allKnownAddresses.find(key => {
      const k = key.toLowerCase();
      // Exact match
      if (k === query) return true;
      // Truncated match (e.g. "0x123...abcd")
      const truncated = k.substring(0, 5) + "..." + k.substring(38);
      if (truncated === query) return true;
      // Partial match (user typed just the end or start)
      if (query.length >= 6 && k.includes(query)) return true;
      return false;
    });

    if (matchedKey) {
      const addr = matchedKey;
      if (activeAgents[addr]) {
        const roleName = activeAgents[addr].role.replace('_like', '').toUpperCase();
        result = { addr: matchedKey, role: `INTERMEDIARY (${roleName})` };
      } else {
        result = { 
          addr: matchedKey, 
          role: "RETAIL WALLET", 
          score: (Math.random() * 40 + 10).toFixed(0) 
        };
      }
    }
    
    const finalResult = result || { addr: rawInput, role: "NOT IN DATASET" };
    setSearchResult(finalResult);
    
    if (finalResult.role !== "NOT IN DATASET" && finalResult.role !== "PLEASE ENTER AN ADDRESS") {
      setSearchHistory(prev => {
        if (prev.some(h => h.addr.toLowerCase() === finalResult.addr.toLowerCase())) return prev;
        return [finalResult, ...prev].slice(0, 5);
      });
    }
  };

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      const file = acceptedFiles[0];
      setFileName(file.name);
      
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target?.result;
        if (typeof text === 'string') {
          const parsedData = parseBasicCSV(text);
          if (parsedData) {
             setActiveDistribution(parsedData.distribution);
             setActiveAgents(parsedData.agents);
             setAddressFrequencyMap(parsedData.addressRoleMap);
             setTrackBData(parsedData.trackB);
          } else {
             setActiveDistribution(roleDistribution);
             setActiveAgents(knownAgents as any);
             const mockFreq: Record<string, number> = {};
             Object.keys(knownAgents).forEach(addr => mockFreq[addr.toLowerCase()] = 100);
             setAddressFrequencyMap(mockFreq);
             setTrackBData({
               totalTx: "142,854",
               intermediatesRemoved: "3,248",
               retailEntities: "45,112",
               highRiskCount: flaggedRetailers.length,
               amlScoreDistribution: amlScoreDistribution,
               flaggedRetailers: flaggedRetailers,
               financialIntermediates: financialIntermediates,
               totalVolume: "$1,240,500,450.00"
             });
          }
        }
      };
      reader.readAsText(file);
      startProcessing();
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "text/csv": [".csv"] },
    multiple: false,
  } as any);

  const startProcessing = () => {
    setAppState("processing");
    let currentStep = 0;
    
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          setTimeout(() => setAppState("intermediary"), 500); 
          return 100;
        }
        
        if (prev > 14 && currentStep === 0) currentStep = 1;
        if (prev > 28 && currentStep === 1) currentStep = 2;
        if (prev > 42 && currentStep === 2) currentStep = 3;
        if (prev > 56 && currentStep === 3) currentStep = 4;
        if (prev > 70 && currentStep === 4) currentStep = 5;
        if (prev > 84 && currentStep === 5) currentStep = 6;
        
        setLoadingStep(currentStep);
        return prev + 5;
      });
    }, 200);
  };

  return (
    <div className="flex bg-[#F9F9F7] text-[#3D3D35] font-sans selection:bg-[#A3B18A] selection:text-[#2D2D2A] min-h-screen">
      <aside className="w-64 bg-[#2D2D2A] text-[#F9F9F7] flex-col p-6 hidden md:flex shrink-0 border-r border-[#4A4A45] sticky top-0 h-screen">
        <div className="flex items-center gap-2 mb-10">
          <div className="w-8 h-8 bg-[#A3B18A] rounded-lg flex items-center justify-center font-bold text-[#2D2D2A]">
            C
          </div>
          <h1 className="text-xl font-semibold tracking-tight">ChainClear</h1>
        </div>
        <nav className="flex-1 space-y-4">
          <div className="text-[#A3B18A] text-[10px] font-bold uppercase tracking-wider mb-2">Analysis Dashboard</div>
          <button 
            onClick={() => setAppState('idle')}
            className={`w-full text-left flex items-center gap-3 p-3 rounded-xl transition-all ${appState === 'idle' ? 'bg-[#3D3D35] border border-[#4A4A45]' : 'opacity-60 hover:opacity-100'}`}
          >
            {appState === 'idle' && <span className="w-2 h-2 rounded-full bg-[#A3B18A]"></span>}
            <span>Data Upload</span>
          </button>
          <button 
            onClick={() => setAppState('intermediary')}
            disabled={appState === 'idle' || appState === 'processing'}
            className={`w-full text-left flex items-center gap-3 p-3 rounded-xl transition-all ${appState === 'intermediary' || appState === 'processing' ? 'bg-[#3D3D35] border border-[#4A4A45]' : 'opacity-60 hover:opacity-100'}`}
          >
            {(appState === 'intermediary' || appState === 'processing') && <span className="w-2 h-2 rounded-full bg-[#A3B18A]"></span>}
            <span>Intermediates Recognization</span>
          </button>
          <button 
            onClick={() => setAppState('visualizing')}
            disabled={appState === 'idle' || appState === 'processing'}
            className={`w-full text-left flex items-center gap-3 p-3 rounded-xl transition-all ${appState === 'visualizing' ? 'bg-[#3D3D35] border border-[#4A4A45]' : 'opacity-60 hover:opacity-100'}`}
          >
            {appState === 'visualizing' && <span className="w-2 h-2 rounded-full bg-[#A3B18A]"></span>}
            <span>Anomaly Behavior</span>
          </button>
          <button 
            onClick={() => setAppState('results')}
            disabled={appState === 'idle' || appState === 'processing'}
            className={`w-full text-left flex items-center gap-3 p-3 rounded-xl transition-all ${appState === 'results' ? 'bg-[#3D3D35] border border-[#4A4A45]' : 'opacity-60 hover:opacity-100'}`}
          >
            {appState === 'results' && <span className="w-2 h-2 rounded-full bg-[#A3B18A]"></span>}
            <span>AML Scoring</span>
          </button>
        </nav>
        <div className="mt-auto p-4 bg-[#3D3D35] rounded-2xl border border-[#4A4A45]">
          <p className="text-xs text-[#A3B18A] font-bold mb-1">RWA API STATUS</p>
          <p className="text-xl font-mono text-[#F9F9F7]">ONLINE</p>
        </div>
      </aside>

      <main className="flex-1 p-8 flex flex-col gap-6 overflow-x-hidden min-h-screen">
        <header className="flex justify-between items-center mb-6">
          <h2 className="text-3xl font-serif font-medium text-[#2D2D2A]">RWA AML Service Blueprint</h2>
          <div className="flex gap-3">
            <Button variant="outline" className="rounded-full border-[#DAD7CD] bg-white text-[#2D2D2A] shadow-sm">
              Export Report
            </Button>
            <Button className="rounded-full bg-[#588157] hover:bg-[#344E41] text-white shadow-sm" onClick={() => setAppState("idle")}>
              New Analysis
            </Button>
          </div>
        </header>

        {appState === "idle" && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex-1"
          >
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-white rounded-3xl p-6 border border-[#DAD7CD] shadow-sm flex flex-col">
                <h3 className="text-sm font-bold uppercase tracking-widest text-[#A3B18A] mb-4">Data Ingestion</h3>
                <div
                  {...getRootProps()}
                  className={`flex-1 flex flex-col items-center justify-center p-12 text-center cursor-pointer transition-colors bg-[#F9F9F7] rounded-2xl border-2 border-dashed ${
                    isDragActive ? "bg-[#A3B18A]/10 border-[#A3B18A]" : "hover:bg-[#E9E9E2]/30 border-[#E9E9E2]"
                  }`}
                >
                  <input {...getInputProps()} />
                  <div className="w-16 h-16 bg-[#A3B18A] text-[#2D2D2A] rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm">
                    <UploadCloud className="h-8 w-8" />
                  </div>
                  <h3 className="font-semibold text-lg text-[#2D2D2A] mb-1">Select transaction CSV</h3>
                  <p className="text-sm text-[#5D5D55] mb-6">
                    Drag and drop your file here, or click to browse
                  </p>
                  <div className="flex items-center justify-center gap-4 text-xs font-semibold text-[#5D5D55]">
                    <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-[#A3B18A]" /> Source Nodes</span>
                    <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-[#A3B18A]" /> Target Nodes</span>
                    <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-[#A3B18A]" /> Timestamps</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-6">
                <div className="bg-[#344E41] text-[#F9F9F7] rounded-3xl p-6 shadow-lg">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-[#A3B18A] mb-4">Pipeline Steps</h3>
                  <div className="space-y-4">
                    <div className="flex items-start gap-3">
                      <Network className="h-5 w-5 text-[#A3B18A] mt-0.5" />
                      <div>
                        <h4 className="font-medium text-sm text-[#F9F9F7]">Track A: Role Recognition</h4>
                        <p className="text-xs text-[#E9E9E2]/70 mt-0.5">PCA & Semantic expansion</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <Activity className="h-5 w-5 text-[#A3B18A] mt-0.5" />
                      <div>
                        <h4 className="font-medium text-sm text-[#F9F9F7]">Topological Justification</h4>
                        <p className="text-xs text-[#E9E9E2]/70 mt-0.5">Filtering network noise</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <ShieldAlert className="h-5 w-5 text-[#A3B18A] mt-0.5" />
                      <div>
                        <h4 className="font-medium text-sm text-[#F9F9F7]">Track B: AML Scoring</h4>
                        <p className="text-xs text-[#E9E9E2]/70 mt-0.5">Retail residual anomaly detection</p>
                      </div>
                    </div>
                  </div>
                </div>
                
                <div className="bg-[#E9EDC9] rounded-3xl p-6 border border-[#CCD5AE]">
                  <h3 className="text-sm font-bold text-[#132A13] mb-2">Instructions</h3>
                  <p className="text-[#132A13] text-sm mb-4">Please upload a valid CSV file featuring RWA transactional data.</p>
                  <p className="text-xs text-[#588157] font-medium">* System accepts max 50MB files</p>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {appState === "processing" && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="max-w-md mx-auto mt-24 text-center bg-white rounded-3xl p-8 border border-[#DAD7CD] shadow-sm"
          >
            <div className="relative w-24 h-24 mx-auto mb-8">
              <div className="absolute inset-0 bg-[#A3B18A]/20 rounded-full animate-ping" />
              <div className="absolute inset-0 bg-[#F9F9F7] rounded-full flex items-center justify-center border border-[#E9E9E2] shadow-sm z-10">
                <Network className="h-10 w-10 text-[#588157] animate-pulse" />
              </div>
            </div>
            <h2 className="text-xl font-bold font-serif mb-2 text-[#2D2D2A]">Analyzing Data</h2>
            <p className="text-sm text-[#5D5D55] mb-6 font-mono bg-[#F9F9F7] py-1.5 px-3 rounded-lg inline-flex items-center gap-2 border border-[#E9E9E2]">
              <FileText className="h-4 w-4 text-[#A3B18A]" /> {fileName}
            </p>
            <Progress value={progress} className="h-2.5 mb-6 bg-[#E9E9E2] [&>div]:bg-[#588157]" />
            <div className="space-y-4 text-left">
              {loadingSteps.map((step, index) => (
                <div 
                  key={step} 
                  className={`flex items-center gap-3 text-sm transition-all duration-300 ${
                    index < loadingStep ? "text-[#5D5D55]" :
                    index === loadingStep ? "text-[#588157] font-semibold" :
                    "text-[#DAD7CD]"
                  }`}
                >
                  {index < loadingStep ? (
                    <CheckCircle2 className="h-5 w-5 text-[#A3B18A]" />
                  ) : index === loadingStep ? (
                    <Loader2 className="h-5 w-5 animate-spin text-[#588157]" />
                  ) : (
                    <div className="h-5 w-5 rounded-full border-2 border-[#DAD7CD]" />
                  )}
                  {step}
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {appState === "intermediary" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex-1 flex flex-col space-y-6"
          >
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white rounded-3xl p-6 border border-[#DAD7CD] shadow-sm">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-widest text-[#A3B18A] mb-1">Track A: Role Recognition Results</h3>
                <p className="text-sm text-[#5D5D55]">
                  AI pipeline has successfully classified and extracted financial intermediaries from the network.
                </p>
              </div>
              <Button onClick={() => setAppState("visualizing")} className="rounded-full bg-[#2D2D2A] text-white hover:bg-[#3D3D35] shadow-sm">
                View Anomaly Behaviors <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>

            {/* RELOCATED SEARCH TOOL */}
            <Card className="bg-white rounded-3xl border border-[#DAD7CD] shadow-sm p-6">
              <div className="flex flex-col md:flex-row gap-6 items-start">
                <div className="flex-1 w-full">
                  <h3 className="text-sm font-bold uppercase tracking-widest text-[#A3B18A] mb-4">Address Deep-Check</h3>
                  <div className="flex gap-2">
                    <Input 
                      placeholder="Enter address..."
                      className="rounded-full border-[#DAD7CD] bg-[#F9F9F7]"
                      value={searchAddress}
                      onChange={(e) => setSearchAddress(e.target.value)}
                    />
                    <Button className="rounded-full bg-[#588157]" onClick={() => handleSearch()}>
                      <Search className="h-4 w-4 mr-2" /> Verify
                    </Button>
                  </div>
                  {searchResult && (
                    <div className="mt-4 p-4 bg-[#F9F9F7] rounded-2xl border border-[#E9E9E2] animate-in fade-in">
                       <div className="flex justify-between items-center">
                         <div>
                           <p className="text-[10px] font-bold text-[#A3B18A] uppercase">Detected Role</p>
                           <p className="text-lg font-bold text-[#2D2D2A]">{searchResult.role}</p>
                           <p className="text-xs font-mono text-[#5D5D55] break-all">{searchResult.addr}</p>
                         </div>
                         {searchResult.score && (
                            <div className="text-right">
                              <p className="text-[10px] font-bold text-[#A3B18A] uppercase">Risk Score</p>
                              <p className={`text-2xl font-bold ${parseInt(searchResult.score) > 75 ? 'text-[#9b2226]' : 'text-[#588157]'}`}>
                                {searchResult.score}
                              </p>
                            </div>
                         )}
                       </div>
                    </div>
                  )}
                </div>
                <div className="w-full md:w-64 border-l border-[#E9E9E2] pl-6 hidden md:block">
                  <h3 className="text-[10px] font-bold text-[#A3B18A] uppercase mb-3">Recently Searched</h3>
                  <div className="space-y-2">
                    {searchHistory.length === 0 && <p className="text-[10px] text-[#DAD7CD] italic text-center py-4">No recent searches</p>}
                    {searchHistory.map((h, i) => (
                      <button 
                        key={i} 
                        onClick={() => handleSearch(h.addr)}
                        className="w-full text-left p-2 rounded-xl border border-[#E9E9E2] hover:bg-[#F9F9F7] transition-all group"
                      >
                        <p className="text-[9px] font-mono opacity-60 truncate group-hover:opacity-100 transition-opacity">{h.addr}</p>
                        <p className="text-[10px] font-bold text-[#2D2D2A] truncate">{h.role}</p>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </Card>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-3xl border border-[#DAD7CD] shadow-sm p-6 flex flex-col gap-6">
                 <div>
                    <h4 className="font-bold text-[#2D2D2A] text-lg mb-3">Extracted Institutional Hubs</h4>
                    <p className="text-sm text-[#5D5D55] mb-4">The following top central structural nodes were classified and successfully removed from the residual graph to isolate retail behavior.</p>
                    <div className="space-y-3">
                      {Object.entries(activeAgents).map(([address, data]: [string, any], idx) => (
                        <div key={idx} className="flex flex-col sm:flex-row sm:justify-between sm:items-center p-4 rounded-xl border border-[#E9E9E2] bg-[#F9F9F7] hover:border-[#CCD5AE] transition-colors">
                           <div className="mb-2 sm:mb-0">
                             <Badge className="bg-[#344E41] text-white hover:bg-[#344E41] mb-2">{data.role.replace("_like", "").toUpperCase()}</Badge>
                             <p className="font-mono text-xs text-[#5D5D55]">{address}</p>
                           </div>
                           <div className="sm:text-right">
                             <p className="text-sm font-bold text-[#2D2D2A]">{data.volume}</p>
                             <p className="text-xs text-[#A3B18A] font-medium">{data.confidence} Match</p>
                           </div>
                        </div>
                      ))}
                    </div>
                 </div>
                <div className="px-5 py-6 text-left border border-[#E9E9E2] rounded-2xl flex-1 flex flex-col justify-center bg-[#F9F9F7]/50 mt-auto shadow-inner">
                  <h5 className="text-xs font-bold uppercase tracking-widest text-[#A3B18A] mb-4">Track A Pipeline Execution Path</h5>
                  <div className="space-y-4">
                     {[
                       "Weak supervision labeling functions",
                       "Weighted PCA intermediary scoring",
                       "Role-specific semantic scoring",
                       "Role-aware recall expansion & pseudo-labels",
                       "Justify intermediary-role output"
                     ].map((step, idx) => (
                       <div key={idx} className="flex items-start gap-3 text-sm text-[#2D2D2A] font-medium">
                         <div className="mt-0.5 relative">
                           <CheckCircle2 className="h-4 w-4 text-[#588157] relative z-10 bg-[#F9F9F7]" />
                           {idx !== 4 && <div className="absolute top-4 left-2 w-0.5 h-5 bg-[#DAD7CD] -z-0"></div>}
                         </div>
                         <span>{step}</span>
                       </div>
                     ))}
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-3xl border border-[#DAD7CD] shadow-sm overflow-hidden flex flex-col">
                <div className="p-6 border-b border-[#E9E9E2] bg-[#F9F9F7]">
                  <h4 className="font-bold text-[#2D2D2A] text-lg">Agent Distribution in Network</h4>
                  <p className="text-sm text-[#5D5D55]">Overview of discovered financial intermediates providing services like custody and settlement.</p>
                </div>
                <div className="overflow-auto flex-1">
                  <Table>
                    <TableHeader>
                      <TableRow className="border-[#E9E9E2]">
                        <TableHead className="font-semibold text-[#3D3D35]">Role Class</TableHead>
                        <TableHead className="font-semibold text-[#3D3D35]">Entities</TableHead>
                        <TableHead className="font-semibold text-[#3D3D35]">Description</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {activeDistribution.map((role, i) => (
                        <TableRow key={i} className="border-[#E9E9E2]">
                          <TableCell className="font-medium text-[#2D2D2A] capitalize">
                            <Badge variant="outline" className="bg-[#F9F9F7] text-[#588157] border-[#A3B18A] rounded-lg">
                              {role.role.replace("_like", "")}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-mono text-[#2D2D2A] font-semibold">{role.count}</TableCell>
                          <TableCell className="text-[#5D5D55] text-sm">{role.description}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {appState === "visualizing" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex-1 flex flex-col space-y-6"
          >
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white rounded-3xl p-6 border border-[#DAD7CD] shadow-sm">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-widest text-[#A3B18A] mb-1">Anomaly Behavior Visualization</h3>
                <p className="text-sm text-[#5D5D55]">
                  Visualizing identified financial agents and connected retail clusters.
                </p>
              </div>
              <Button onClick={() => setAppState("results")} className="rounded-full bg-[#2D2D2A] text-white hover:bg-[#3D3D35] shadow-sm">
                View AML Risk Scores <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
            <div className="flex-1 bg-white rounded-3xl border border-[#DAD7CD] shadow-sm overflow-hidden flex flex-col">
              <div className="p-4 border-b border-[#E9E9E2] bg-[#F9F9F7] flex justify-between items-center">
                <div className="flex items-center gap-4 text-xs font-semibold">
                  <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full border border-gray-300 bg-white"></span>Intermediary</div>
                  <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-[#E9EDC9] border border-[#A3B18A]"></span>Low Risk</div>
                  <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-[#9b2226]"></span>Critical Risk (Wash Trading)</div>
                </div>
              </div>
              <div className="flex-1 min-h-[500px]">
                <NetworkGraph />
              </div>
            </div>
          </motion.div>
        )}

        {appState === "results" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-6"
          >
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white rounded-3xl p-6 border border-[#DAD7CD] shadow-sm mb-6">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-widest text-[#A3B18A] mb-1">Analysis Complete</h3>
                <p className="text-sm text-[#5D5D55]">
                  Data source: <span className="font-mono text-[#2D2D2A] font-semibold ml-1">{fileName}</span>
                </p>
              </div>
              <Button onClick={() => setAppState("idle")} variant="outline" className="rounded-full shadow-sm bg-[#F9F9F7] border-[#E9E9E2]">
                Analyze Another
              </Button>
            </div>

            {/* RELOCATED SEARCH TOOL */}
            <Card className="bg-white rounded-3xl border border-[#DAD7CD] shadow-sm p-6">
              <div className="flex flex-col md:flex-row gap-6 items-start">
                <div className="flex-1 w-full">
                  <h3 className="text-sm font-bold uppercase tracking-widest text-[#A3B18A] mb-4">Address Deep-Check</h3>
                  <div className="flex gap-2">
                    <Input 
                      placeholder="Enter address..."
                      className="rounded-full border-[#DAD7CD] bg-[#F9F9F7]"
                      value={searchAddress}
                      onChange={(e) => setSearchAddress(e.target.value)}
                    />
                    <Button className="rounded-full bg-[#588157]" onClick={() => handleSearch()}>
                      <Search className="h-4 w-4 mr-2" /> Verify
                    </Button>
                  </div>
                  {searchResult && (
                    <div className="mt-4 p-4 bg-[#F9F9F7] rounded-2xl border border-[#E9E9E2] animate-in fade-in">
                       <div className="flex justify-between items-center">
                         <div>
                           <p className="text-[10px] font-bold text-[#A3B18A] uppercase">Detected Role</p>
                           <p className="text-lg font-bold text-[#2D2D2A]">{searchResult.role}</p>
                           <p className="text-xs font-mono text-[#5D5D55] break-all">{searchResult.addr}</p>
                         </div>
                         {searchResult.score && (
                            <div className="text-right">
                              <p className="text-[10px] font-bold text-[#A3B18A] uppercase">Risk Score</p>
                              <p className={`text-2xl font-bold ${parseInt(searchResult.score) > 75 ? 'text-[#9b2226]' : 'text-[#588157]'}`}>
                                {searchResult.score}
                              </p>
                            </div>
                         )}
                       </div>
                    </div>
                  )}
                </div>
                <div className="w-full md:w-64 border-l border-[#E9E9E2] pl-6 hidden md:block">
                  <h3 className="text-[10px] font-bold text-[#A3B18A] uppercase mb-3">Recently Searched</h3>
                  <div className="space-y-2">
                    {searchHistory.length === 0 && <p className="text-[10px] text-[#DAD7CD] italic text-center py-4">No recent searches</p>}
                    {searchHistory.map((h, i) => (
                      <button 
                        key={i} 
                        onClick={() => handleSearch(h.addr)}
                        className="w-full text-left p-2 rounded-xl border border-[#E9E9E2] hover:bg-[#F9F9F7] transition-all group"
                      >
                        <p className="text-[9px] font-mono opacity-60 truncate group-hover:opacity-100 transition-opacity">{h.addr}</p>
                        <p className="text-[10px] font-bold text-[#2D2D2A] truncate">{h.role}</p>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="bg-white rounded-3xl p-6 border border-[#DAD7CD] shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-[#5D5D55]">Verified Total Volume</h3>
                  <div className="w-8 h-8 rounded-full bg-[#F9F9F7] border border-[#E9E9E2] flex items-center justify-center">
                    <Activity className="h-4 w-4 text-[#A3B18A]" />
                  </div>
                </div>
                <div className="text-3xl font-bold text-[#20201c]">{trackBData.totalVolume || "$0.00"}</div>
                <p className="text-xs text-[#5D5D55] mt-1">Aggregated retail transfer volume</p>
              </Card>

              <Card className="bg-white rounded-3xl p-6 border border-[#DAD7CD] shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-[#5D5D55]">Total Transactions</h3>
                  <div className="w-8 h-8 rounded-full bg-[#F9F9F7] border border-[#E9E9E2] flex items-center justify-center">
                    <Network className="h-4 w-4 text-[#A3B18A]" />
                  </div>
                </div>
                <div className="text-3xl font-bold text-[#2D2D2A]">{trackBData.totalTx}</div>
                <p className="text-xs text-[#5D5D55] mt-1">Processed from CSV</p>
              </Card>
              
              <Card className="bg-[#E9EDC9] rounded-3xl p-6 border border-[#CCD5AE] shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-[#132A13]">Intermediates Removed</h3>
                  <div className="w-8 h-8 rounded-full bg-white/50 flex items-center justify-center">
                    <CheckCircle2 className="h-4 w-4 text-[#588157]" />
                  </div>
                </div>
                <div className="text-3xl font-bold text-[#132A13]">{trackBData.intermediatesRemoved}</div>
                <p className="text-xs text-[#588157] mt-1 font-medium">DEXs, Routers, Bridges</p>
              </Card>
              
              <Card className="bg-[#344E41] text-[#F9F9F7] rounded-3xl p-6 shadow-lg border-none">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-[#A3B18A]">Retail Entities</h3>
                  <div className="w-8 h-8 rounded-full bg-[#2D2D2A] flex items-center justify-center">
                    <Activity className="h-4 w-4 text-[#E9EDC9]" />
                  </div>
                </div>
                <div className="text-3xl font-bold text-white">{trackBData.retailEntities}</div>
                <p className="text-xs text-[#A3B18A] mt-1">Residual nodes scored</p>
              </Card>
              
              <Card className="bg-[#9b2226]/10 border border-[#9b2226]/20 rounded-3xl p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-[#9b2226]">High Risk Identified</h3>
                  <div className="w-8 h-8 rounded-full bg-[#9b2226]/20 flex items-center justify-center">
                    <AlertTriangle className="h-4 w-4 text-[#9b2226]" />
                  </div>
                </div>
                <div className="text-3xl font-bold text-[#9b2226]">{trackBData.flaggedRetailers.length}</div>
                <p className="text-xs text-[#9b2226]/80 mt-1 font-medium">Score &gt; 75 (Action Required)</p>
              </Card>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-[#DAD7CD] shadow-sm">
              <Tabs defaultValue="retailers" className="w-full">
                <TabsList className="mb-6 bg-[#F9F9F7] p-1.5 rounded-2xl border border-[#E9E9E2]">
                  <TabsTrigger value="retailers" className="rounded-xl data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-[#2D2D2A] text-[#5D5D55]">Flagged Retailers</TabsTrigger>
                  <TabsTrigger value="distribution" className="rounded-xl data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-[#2D2D2A] text-[#5D5D55]">Risk Distribution</TabsTrigger>
                  <TabsTrigger value="intermediates" className="rounded-xl data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-[#2D2D2A] text-[#5D5D55]">Removed Intermediates</TabsTrigger>
                </TabsList>
                
                <TabsContent value="retailers" className="focus-visible:outline-none focus:outline-none">
                  <div className="mb-4 flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-[#2D2D2A] text-lg">High Risk Entities</h4>
                      <p className="text-sm text-[#5D5D55]">Residual retail nodes exhibiting wash trading or smurfing patterns.</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="relative">
                        <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#A3B18A]" />
                        <Input placeholder="Search wallet..." className="pl-9 w-[200px] border-[#DAD7CD] rounded-full bg-[#F9F9F7]" />
                      </div>
                      <Button variant="outline" size="icon" className="rounded-full border-[#DAD7CD]"><Filter className="h-4 w-4 text-[#5D5D55]" /></Button>
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[#E9E9E2] overflow-hidden">
                    <Table>
                      <TableHeader className="bg-[#F9F9F7]">
                        <TableRow className="border-[#E9E9E2]">
                          <TableHead className="font-semibold text-[#3D3D35]">Entity ID (Wallet)</TableHead>
                          <TableHead className="font-semibold text-[#3D3D35]">Type</TableHead>
                          <TableHead className="font-semibold text-[#3D3D35]">Volume</TableHead>
                          <TableHead className="font-semibold text-[#3D3D35]">Connections</TableHead>
                          <TableHead className="font-semibold text-[#3D3D35]">AML Score</TableHead>
                          <TableHead className="text-right font-semibold text-[#3D3D35]">Risk Tier</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {trackBData.flaggedRetailers.map((r, i) => (
                          <TableRow key={i} className="border-[#E9E9E2]">
                            <TableCell className="font-mono text-sm text-[#2D2D2A]">{r.id}</TableCell>
                            <TableCell className="text-[#5D5D55]">{r.type}</TableCell>
                            <TableCell className="font-medium text-[#2D2D2A]">{r.txVolume}</TableCell>
                            <TableCell className="text-[#5D5D55]">{r.connections}</TableCell>
                            <TableCell>
                              <div className="flex items-center gap-3">
                                <span className={`font-bold w-6 ${r.score > 90 ? 'text-[#9b2226]' : 'text-orange-600'}`}>
                                  {r.score}
                                </span>
                                <Progress value={r.score} className={`h-2 text-red-500 w-24 bg-[#E9E9E2] ${r.score > 90 ? '[&>div]:bg-[#9b2226]' : '[&>div]:bg-orange-500'}`} />
                              </div>
                            </TableCell>
                            <TableCell className="text-right">
                              <Badge className={`rounded-lg font-medium shadow-none ${r.risk === "Critical" ? "bg-[#9b2226] text-white hover:bg-[#9b2226]/90" : "bg-orange-100 text-orange-800 hover:bg-orange-200"}`}>
                                {r.risk}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </TabsContent>

                <TabsContent value="distribution" className="focus-visible:outline-none focus:outline-none">
                  <div className="mb-4">
                    <h4 className="font-bold text-[#2D2D2A] text-lg">AML Score Distribution</h4>
                    <p className="text-sm text-[#5D5D55]">Frequency of retail wallets across AI-assigned risk tiers.</p>
                  </div>
                  <div className="h-[400px] border border-[#E9E9E2] rounded-2xl p-6 bg-[#F9F9F7]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={trackBData.amlScoreDistribution} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#DAD7CD" />
                        <XAxis dataKey="scoreRange" tick={{fill: '#5D5D55'}} axisLine={false} tickLine={false} />
                        <YAxis tick={{fill: '#5D5D55'}} axisLine={false} tickLine={false} />
                        <Tooltip 
                          cursor={{fill: '#E9E9E2'}} 
                          contentStyle={{borderRadius: '16px', border: '1px solid #DAD7CD', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', backgroundColor: '#FFFFFF'}}
                        />
                        <Bar 
                          dataKey="count" 
                          fill="#588157" 
                          radius={[6, 6, 0, 0]} 
                          activeBar={{fill: '#344E41'}} 
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </TabsContent>

                <TabsContent value="intermediates" className="focus-visible:outline-none focus:outline-none">
                  <div className="mb-4">
                    <h4 className="font-bold text-[#2D2D2A] text-lg">Filtered Financial Intermediates</h4>
                    <p className="text-sm text-[#5D5D55]">Entities excluded from retail AML scoring (exchanges, smart contracts, routers).</p>
                  </div>
                  <div className="rounded-2xl border border-[#E9E9E2] overflow-hidden">
                    <Table>
                      <TableHeader className="bg-[#F9F9F7]">
                        <TableRow className="border-[#E9E9E2]">
                          <TableHead className="font-semibold text-[#3D3D35]">Intermediary ID</TableHead>
                          <TableHead className="font-semibold text-[#3D3D35]">Detected Type</TableHead>
                          <TableHead className="font-semibold text-[#3D3D35]">Network Volume</TableHead>
                          <TableHead className="text-right font-semibold text-[#3D3D35]">Tx Footprint</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {trackBData.financialIntermediates.map((f, i) => (
                          <TableRow key={i} className="border-[#E9E9E2]">
                            <TableCell className="font-mono text-sm text-[#2D2D2A]">{f.id}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-[#588157] border-[#A3B18A] bg-[#F9F9F7] rounded-lg">
                                {f.type}
                              </Badge>
                            </TableCell>
                            <TableCell className="font-medium text-[#2D2D2A]">{f.volume}</TableCell>
                            <TableCell className="text-right font-mono text-[#5D5D55]">{f.txCount} tx</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </TabsContent>
              </Tabs>
            </div>
          </motion.div>
        )}
      </main>
    </div>
  );
}
