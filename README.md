# 🛍️ Shopping Chat Agent (Mobiles)

[![Built with FastAPI](https://img.shields.io/badge/Built%20with-FastAPI-009688?logo=fastapi)](https://fastapi.tiangolo.com/)
[![Database: Supabase](https://img.shields.io/badge/Database-Supabase-3ECF8E?logo=supabase)](https://supabase.com/)
[![LLM-Powered](https://img.shields.io/badge/AI-GPT%20%7C%20Gemini-blueviolet?logo=google)]()
[![License: GNU3](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

> An AI-powered shopping assistant that helps users **discover, compare, and buy mobile phones** through natural-language chat.

---


The **Shopping Chat Agent** makes mobile shopping **simpler, faster, and conversational**.  
It understands user intent, searches phones intelligently, compares models, and explains trade-offs.

🗣️ **Example Queries:**
- “Best camera phone under ₹30k?”
- “Compare Pixel 8a vs OnePlus 12R.”
- “Compact Android phone with good one-hand use.”
- “Battery king around ₹15k.”

---

## ✨ Features

| Feature | Description |
|----------|--------------|
| 🤖 **Natural-Language Understanding** | Parses open-ended queries into structured filters and actions. |
| 💡 **Smart Recommendations** | Ranks and suggests phones based on price, performance, and user intent. |
| ⚖️ **Comparison Engine** | Compares specs, highlights pros/cons, and explains trade-offs. |
| 🧱 **Adversarial Prompt Safety** | Handles irrelevant or malicious inputs gracefully. |
| 💬 **Web Chat Interface** | Interactive UI to talk to the agent and view rich results. |


---

## ⚙️ Tech Stack

| Layer | Technology |
|-------|-------------|
| **Backend API** | FastAPI and Langchain |
| **Frontend** |  React + Tailwind |
| **Database** |  Supabase (PostgreSQL + Vector) |
| **AI / LLM** |  Gemini |
| **Embeddings** | Gemini |

---

## ⚙️ Installation

### 🖥️ Backend Setup

#### Create Table
#### 📱 Table: `phones`

| Column Name  | Type         | Constraints / Default        | Description |
|---------------|--------------|------------------------------|--------------|
| **id** | `BIGSERIAL` | `PRIMARY KEY` | Unique phone identifier |
| **brand** | `TEXT` | `NOT NULL` | Brand name (e.g., Samsung, Apple) |
| **model** | `TEXT` | `NOT NULL` | Model name (e.g., Galaxy S23 FE) |
| **price_inr** | `INTEGER` | — | Price in Indian Rupees |
| **camera_mp** | `NUMERIC` | — | Camera resolution in megapixels |
| **camera_score** | `NUMERIC` | — | Computed camera quality score |
| **battery_mah** | `INTEGER` | — | Battery capacity in mAh |
| **chipset** | `TEXT` | — | Processor name (e.g., Snapdragon 8 Gen 3) |
| **specs** | `JSONB` | — | Additional specifications in JSON format |
| **buy_link** | `TEXT` | — | URL to purchase the phone |

See in utils to get the example
#### Create a virtual environment
```bash
python -m venv .backend
```
#### Activate the environment
    Windows
```bash
.backend\Scripts\activate
```
macOS/Linux
```bash
    source .backend/bin/activate
```
#### Install dependencies
```bash
pip install -r requirements.txt
```
#### Run the backend server
```bash
python3 -m backend.main
```
### Frontend Setup
#### Navigate to the frontend directory
```bash
cd chatbot-frontend
```
#### Install npm packages
```bash
npm install
```
#### Start the development server
```bash
npm run dev
```
## ☢ Limitations
- Connected to a DB so no upto date with lastest and greatest
- System prompt optimized specifically for Gemini

