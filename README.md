# ChainClear - RWA AML Screening MVP

ChainClear is an advanced Anti-Money Laundering (AML) SaaS product tailored specifically for Real World Asset (RWA) trading in the Web3 space. 

This repository contains both the **Frontend UI Prototype** (built in React) and the **Machine Learning Pipeline Data Science Files** (built in Python). Together, they demonstrate a complete, end-to-end Enterprise SaaS architecture.

## Live Demo Deployment

**Live Application URL:** https://ais-pre-ctbcfnfkvmzbbmqpigzntd-386528394332.asia-southeast1.run.app


## Project Overview

### The Problem
When tracking illicit funds in RWA Web3 trading, financial intermediaries (DEXs, bridges, smart contract routers) create massive "noise" in transaction graphs. Retail wallets often look suspicious simply by interacting with these hubs, leading to false positives in AML scoring.

### The Solution (How ChainClear Works)
1. **Network Ingestion (CSV)**: We ingest raw transaction data.
2. **Intermediate Detection**: An AI model identifies structural hubs acting as financial intermediaries (Custodians, Settlement layers, Routers) and strips them out.
3. **Retailer Residual Graph**: After removing the noise, we are left with the "residual" connections among retail wallets. 
4. **GNN AML Scoring**: A Graph Neural Network analyzes the residual graph to detect actual illicit patterns (e.g., wash trading, smurfing, ring transactions) and assigns each wallet a Tier 1-4 AML Risk Score.

---

## Technical Architecture & Stack

### 1. Frontend Web App Blueprint (This Directory)
A modern, responsive dashboard built to showcase the SaaS commercialization layer.
- **Framework:** React 18 + TypeScript + Vite
- **Styling:** Tailwind CSS (Custom "Natural Tones" Theme)
- **Graph Visualization:** Interactive GNN mapping representation
- **Components:** shadcn/ui
- **Charts:** Recharts

### 2. Backend Data Science / AI Engine (Python Files)
The heavy lifting of the RWA Data evaluation.
- **Tools:** `pandas`, `networkx`, `scikit-learn`
- **Machine Learning Flow (Included Scripts):** 
  - Dual-track RWA model evaluation (`ws_pca_dualtrack_evaluate_666_colab_v1.py`)
  - Leakage-controlled AML evaluation (`aml_deleaked_model_check_666_colab_v1.py`)
  - Intermediate Role Classification (PCA output analysis)


---

##  Key Features Recap

Unlike static prototypes, ChainClear performs real-time evaluation of any uploaded CSV:
- **Frequency-based Role Recognition**: Automatically identifies Intermediaries vs Retailers based on transaction frequency (e.g., > 5 transactions).
- **Address Deep-Check**: Features a "Smart Search" that captures full addresses or truncated IDs to verify their role in the network.
- **Real-time GNN Residual Scoring**: Dynamically calculates AML Risk Scores and distributions after noise removal.

---

## Local Development Setup (Frontend)

To run the dashboard on your machine:
1. `npm install`
2. `npm run dev`
3. Open `http://localhost:3000`
